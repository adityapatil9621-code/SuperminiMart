
import { prisma } from "../../config/database.js";
import { logger } from "../../shared/logger.js";
import { sendPushToUser } from "./push.service.js";
import { buildOrderNotification } from "./notification.service.js";

const POLL_INTERVAL_MS = 2000;
const LEASE_DURATION_MS = 2 * 60 * 1000;
const MAX_ATTEMPTS = 8;

let running = false;
let workerPromise = null;

const sleep = (ms) =>
  new Promise((resolve) => setTimeout(resolve, ms));

async function claimNextEvent() {
  const leaseUntil = new Date(Date.now() + LEASE_DURATION_MS);

  const events = await prisma.$queryRaw`
    UPDATE "OutboxEvent"
    SET
      "status" = 'PROCESSING',
      "attempts" = "attempts" + 1,
      "availableAt" = ${leaseUntil}
    WHERE "id" = (
      SELECT "id"
      FROM "OutboxEvent"
      WHERE
        "attempts" < ${MAX_ATTEMPTS}
        AND (
          ("status" = 'PENDING' AND "availableAt" <= NOW())
          OR
          ("status" = 'PROCESSING' AND "availableAt" <= NOW())
        )
      ORDER BY "createdAt" ASC
      FOR UPDATE SKIP LOCKED
      LIMIT 1
    )
    RETURNING
      "id",
      "eventType",
      "aggregateId",
      "payload",
      "attempts"
  `;

  return events[0] || null;
}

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
      { eventId: event.id, attempts: event.attempts },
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
}

async function processEvent(event) {
  try {
    if (event.eventType !== "ORDER_STATUS_CHANGED") {
      logger.warn(
        { eventId: event.id, eventType: event.eventType },
        "Unsupported outbox event type"
      );

      await markCompleted(event.id);
      return;
    }

    const notification = buildOrderNotification(event);

    if (!notification) {
      await markCompleted(event.id);
      return;
    }

    const order = await prisma.order.findUnique({
      where: { id: event.aggregateId },
      select: {
        id: true,
        userId: true,
      },
    });

    if (!order) {
      throw new Error(
        `Order not found for notification event ${event.id}`
      );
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
      "Order notification event processed"
    );
  } catch (error) {
    logger.error(
      { err: error, eventId: event.id },
      "Notification event processing failed"
    );

    try {
      await markForRetry(event);
    } catch (retryError) {
      logger.error(
        { err: retryError, eventId: event.id },
        "Could not schedule notification retry"
      );
    }
  }
}

async function runWorker() {
  logger.info("Notification outbox worker started");

  while (running) {
    try {
      const event = await claimNextEvent();

      if (!event) {
        await sleep(POLL_INTERVAL_MS);
        continue;
      }

      await processEvent(event);
    } catch (error) {
      logger.error(
        { err: error },
        "Notification worker polling error"
      );

      await sleep(POLL_INTERVAL_MS);
    }
  }

  logger.info("Notification outbox worker stopped");
}

export function startNotificationWorker() {
  if (running) return;

  running = true;
  workerPromise = runWorker();
}

export async function stopNotificationWorker() {
  if (!running) return;

  running = false;

  if (workerPromise) {
    await workerPromise;
    workerPromise = null;
  }
}
