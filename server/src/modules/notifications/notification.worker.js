
import { prisma } from "../../config/database.js";
import { logger } from "../../shared/logger.js";
import { env } from "../../config/env.js";
import { sendPushToUser } from "./push.service.js";
import { buildOrderNotification } from "./notification.service.js";
import { sendWhatsAppTemplate } from "./whatsapp.service.js";
import { processProductIndexEvent } from "../products/product-search.service.js";

const POLL_INTERVAL_MS = 2000;
const LEASE_DURATION_MS = 2 * 60 * 1000;
const MAX_ATTEMPTS = 8;

const WHATSAPP_TEMPLATES = {
  CONFIRMED: "order_confirmed",
  PREPARING: "order_preparing",
  OUT_FOR_DELIVERY: "order_out_for_delivery",
  READY_FOR_PICKUP: "order_ready_for_pickup",
  DELIVERED: "order_delivered",
  CANCELLED: "order_cancelled",
};

let running = false;
let workerPromise = null;

const sleep = (ms) =>
  new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Claim one available outbox event.
 *
 * WhatsApp events remain PENDING while WhatsApp is disabled.
 * Push events can still be processed independently.
 */
async function claimNextEvent() {
  const leaseUntil = new Date(Date.now() + LEASE_DURATION_MS);

  const events = await prisma.$queryRaw`
    WITH next_event AS (
      SELECT "id"
      FROM "OutboxEvent"
      WHERE
        "attempts" < ${MAX_ATTEMPTS}
        AND (
          "eventType" <> 'ORDER_STATUS_WHATSAPP'
          OR ${env.WHATSAPP_ENABLED} = TRUE
        )
        AND (
          ("status" = 'PENDING' AND "availableAt" <= NOW())
          OR
          ("status" = 'PROCESSING' AND "availableAt" <= NOW())
        )
      ORDER BY "createdAt" ASC
      LIMIT 1
      FOR UPDATE SKIP LOCKED
    )
    UPDATE "OutboxEvent" AS event
    SET
      "status" = 'PROCESSING',
      "attempts" = event."attempts" + 1,
      "availableAt" = ${leaseUntil}
    FROM next_event
    WHERE event."id" = next_event."id"
    RETURNING
      event."id",
      event."eventType",
      event."aggregateId",
      event."payload",
      event."attempts"
  `;

  return events[0] || null;
}

/**
 * Mark an event completed.
 */
async function markCompleted(eventId) {
  await prisma.outboxEvent.updateMany({
    where: {
      id: eventId,
      status: "PROCESSING",
    },
    data: {
      status: "COMPLETED",
      processedAt: new Date(),
    },
  });
}

/**
 * Schedule a retry with exponential backoff.
 */
async function markForRetry(event) {
  if (event.attempts >= MAX_ATTEMPTS) {
    await prisma.outboxEvent.updateMany({
      where: {
        id: event.id,
        status: "PROCESSING",
      },
      data: {
        status: "FAILED",
      },
    });

    logger.error(
      {
        eventId: event.id,
        attempts: event.attempts,
      },
      "Notification event permanently failed"
    );

    return;
  }

  const delayMs = Math.min(
    5000 * 2 ** (event.attempts - 1),
    5 * 60 * 1000
  );

  await prisma.outboxEvent.updateMany({
    where: {
      id: event.id,
      status: "PROCESSING",
    },
    data: {
      status: "PENDING",
      availableAt: new Date(Date.now() + delayMs),
    },
  });

  logger.warn(
    {
      eventId: event.id,
      attempts: event.attempts,
      retryInMs: delayMs,
    },
    "Notification retry scheduled"
  );
}

/**
 * Process push notification events.
 */
async function processPushEvent(event) {
  const notification = buildOrderNotification(event);

  if (!notification) {
    await markCompleted(event.id);
    return;
  }

  const order = await prisma.order.findUnique({
    where: {
      id: event.aggregateId,
    },
    select: {
      id: true,
      userId: true,
    },
  });

  if (!order) {
    throw new Error(`Order not found: ${event.aggregateId}`);
  }

  const result = await sendPushToUser(
    order.userId,
    notification
  );

  if (result.failed > 0) {
    throw new Error(
      `${result.failed} push notification delivery attempt(s) failed`
    );
  }

  await markCompleted(event.id);

  logger.info(
    {
      eventId: event.id,
      orderId: order.id,
      ...result,
    },
    "Push notification event processed"
  );
}

/**
 * Build template parameters for WhatsApp order notifications.
 */
function buildWhatsAppParameters(order, status) {
  const parameters = [
    order.user.name?.trim() || "Customer",
    order.orderNumber,
  ];

  if (status === "CONFIRMED") {
    parameters.push(
      (order.totalPaise / 100).toFixed(2)
    );

    const address = order.addressSnapshot;

    const addressText = address
      ? [
          address.addressLine1,
          address.addressLine2,
          address.landmark,
          address.city,
          address.state,
          address.pincode,
        ]
            .filter(Boolean)
            .join(", ")
      : "Store pickup";

    parameters.push(addressText || "Store pickup");
  }

  return parameters;
}

/**
 * Process WhatsApp order notification events.
 */
async function processWhatsAppEvent(event) {
  // Defensive check. claimNextEvent should already prevent this.
  if (!env.WHATSAPP_ENABLED) {
    throw new Error(
      "WhatsApp sending is disabled. Event must remain pending."
    );
  }

  const payload = event.payload;

  if (!payload || typeof payload !== "object") {
    throw new Error("Invalid WhatsApp notification payload.");
  }

  const newStatus = payload.newStatus;

  const templateName = WHATSAPP_TEMPLATES[newStatus];

  // No template exists for this status.
  if (!templateName) {
    await markCompleted(event.id);

    logger.info(
      {
        eventId: event.id,
        status: newStatus,
      },
      "WhatsApp notification skipped: no matching template"
    );

    return;
  }

  const order = await prisma.order.findUnique({
    where: {
      id: event.aggregateId,
    },
    select: {
      id: true,
      orderNumber: true,
      totalPaise: true,
      addressSnapshot: true,
      fulfillmentType: true,
      user: {
        select: {
          name: true,
          phone: true,
          whatsappOptIn: true,
        },
      },
    },
  });

  if (!order) {
    throw new Error(
      `Order not found: ${event.aggregateId}`
    );
  }

  // Customer consent is mandatory.
  if (!order.user.whatsappOptIn) {
    await markCompleted(event.id);

    logger.info(
      {
        eventId: event.id,
        orderId: order.id,
      },
      "WhatsApp notification skipped: customer has not opted in"
    );

    return;
  }

  if (!order.user.phone) {
    throw new Error(
      `Customer phone number missing for order ${order.id}`
    );
  }

  const parameters = buildWhatsAppParameters(
    order,
    newStatus
  );

  // Send the approved WhatsApp template.
  const result = await sendWhatsAppTemplate({
    to: order.user.phone,
    templateName,
    parameters,
    languageCode: "en",
  });

  if (result.skipped || !result.messageId) {
    throw new Error(
      `WhatsApp sending failed: ${
        result.reason || "Message ID missing"
      }`
    );
  }

  /**
   * Persist the provider-accepted outbound message and
   * complete the outbox event in one database transaction.
   */
  await prisma.$transaction(async (tx) => {
    await tx.whatsAppMessage.create({
      data: {
        waMessageId: result.messageId,
        direction: "OUTBOUND",
        fromPhone: null,
        toPhone: result.recipient,
        messageType: "template",
        templateName,
        status: "ACCEPTED",
        orderId: order.id,
        payload: {
          templateName,
          languageCode: "en",
          providerAccepted: true,
          orderNumber: order.orderNumber,
        },
      },
    });

    const completion = await tx.outboxEvent.updateMany({
      where: {
        id: event.id,
        status: "PROCESSING",
      },
      data: {
        status: "COMPLETED",
        processedAt: new Date(),
      },
    });

    if (completion.count !== 1) {
      throw new Error(
        `Could not complete WhatsApp outbox event ${event.id}`
      );
    }
  });

  logger.info(
    {
      eventId: event.id,
      orderId: order.id,
      messageId: result.messageId,
      recipient: result.recipient,
      templateName,
    },
    "WhatsApp outbound message accepted and persisted"
  );
}

/**
 * Process a single outbox event.
 */
async function processEvent(event) {
  try {
    switch (event.eventType) {
      case "ORDER_STATUS_CHANGED":
        await processPushEvent(event);
        break;

      case "ORDER_STATUS_WHATSAPP":
        await processWhatsAppEvent(event);
        break;

      case "PRODUCT_INDEX_UPSERT":
      case "PRODUCT_INDEX_REBUILD":
        await processProductIndexEvent(event);
        await markCompleted(event.id);
        logger.info({ eventId: event.id, eventType: event.eventType }, "Product index outbox event processed");
        break;

      default:
        throw new Error(
          `Unsupported outbox event type: ${event.eventType}`
        );
    }
  } catch (error) {
    logger.error(
      {
        err: error,
        eventId: event.id,
        eventType: event.eventType,
      },
      "Notification event processing failed"
    );

    try {
      await markForRetry(event);
    } catch (retryError) {
      logger.error(
        {
          err: retryError,
          eventId: event.id,
        },
        "Could not schedule notification retry"
      );
    }
  }
}

/**
 * Main worker polling loop.
 */
async function runWorker() {
  logger.info("Notification outbox worker started");
  let lastReconciliationAt = Date.now();

  while (running) {
    if (Date.now() - lastReconciliationAt >= 6 * 60 * 60 * 1000) {
      try {
        const { enqueueProductIndexRebuild } = await import("../products/product-search.service.js");
        await enqueueProductIndexRebuild("six-hour-reconciliation");
        lastReconciliationAt = Date.now();
      } catch (error) {
        logger.error({ err: error }, "Could not enqueue product index reconciliation");
      }
    }
    try {
      const event = await claimNextEvent();

      if (!event) {
        await sleep(POLL_INTERVAL_MS);
        continue;
      }

      await processEvent(event);
    } catch (error) {
      logger.error(
        {
          err: error,
        },
        "Notification worker polling error"
      );

      await sleep(POLL_INTERVAL_MS);
    }
  }

  logger.info("Notification outbox worker stopped");
}

/**
 * Start notification worker.
 */
export function startNotificationWorker() {
  if (running) return;

  running = true;
  workerPromise = runWorker();
}

/**
 * Stop notification worker gracefully.
 */
export async function stopNotificationWorker() {
  if (!running) return;

  running = false;

  if (workerPromise) {
    await workerPromise;
    workerPromise = null;
  }
}
