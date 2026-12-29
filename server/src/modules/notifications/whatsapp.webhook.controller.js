
import crypto from "node:crypto";
import { env } from "../../config/env.js";
import { prisma } from "../../config/database.js";
import { logger } from "../../shared/logger.js";

export function verifyWhatsAppWebhook(req, res) {
  const mode = req.query["hub.mode"];
  const token = req.query["hub.verify_token"];
  const challenge = req.query["hub.challenge"];

  if (
    mode === "subscribe" &&
    env.WHATSAPP_VERIFY_TOKEN &&
    token === env.WHATSAPP_VERIFY_TOKEN &&
    typeof challenge === "string"
  ) {
    logger.info("WhatsApp webhook verification successful.");
    return res.status(200).send(challenge);
  }

  logger.warn("WhatsApp webhook verification failed.");
  return res.sendStatus(403);
}

function createEventId(phoneNumberId, eventType, payload) {
  return crypto
    .createHash("sha256")
    .update(JSON.stringify({ phoneNumberId, eventType, payload }))
    .digest("hex");
}

function toDateFromUnixSeconds(value) {
  if (!value || !/^\d+$/.test(String(value))) {
    return null;
  }

  const date = new Date(Number(value) * 1000);

  return Number.isNaN(date.getTime()) ? null : date;
}

/**
 * Extract inbound messages and outbound status callbacks.
 */
function extractEvents(body) {
  const events = [];

  for (const entry of body.entry || []) {
    for (const change of entry.changes || []) {
      if (change.field !== "messages") continue;

      const value = change.value || {};
      const metadata = value.metadata || {};

      const phoneNumberId = metadata.phone_number_id || null;
      const businessPhone = metadata.display_phone_number || null;

      // Incoming customer messages.
      for (const message of value.messages || []) {
        const type = message.type || "unknown";

        const text =
          type === "text" &&
          typeof message.text?.body === "string"
            ? message.text.body
            : null;

        events.push({
          eventType: "MESSAGE_RECEIVED",
          phoneNumberId,
          eventPayload: message,

          message: {
            waMessageId: message.id,
            direction: "INBOUND",
            fromPhone: message.from || null,
            toPhone: businessPhone,
            messageType: type,
            text,
            status: "RECEIVED",
            messageTimestamp: toDateFromUnixSeconds(
              message.timestamp
            ),
            payload: message,
          },
        });
      }

      // Outbound delivery status callbacks.
      for (const status of value.statuses || []) {
        const normalizedStatus = String(
          status.status || "UNKNOWN"
        ).toUpperCase();

        events.push({
          eventType: `MESSAGE_STATUS_${normalizedStatus}`,
          phoneNumberId,
          eventPayload: status,

          message: {
            waMessageId: status.id,
            direction: "OUTBOUND",
            fromPhone: businessPhone,
            toPhone: status.recipient_id || null,
            messageType: "unknown",
            text: null,
            status: normalizedStatus,
            messageTimestamp: toDateFromUnixSeconds(
              status.timestamp
            ),
            failureDetails: status.errors || undefined,
            payload: status,
          },
        });
      }
    }
  }

  return events;
}

const STATUS_PRIORITY = {
  ACCEPTED: 0,
  SENT: 1,
  DELIVERED: 2,
  READ: 3,
};

function shouldUpdateStatus(currentStatus, incomingStatus) {
  // A failed message must not later appear delivered or read.
  if (currentStatus === "FAILED") {
    return false;
  }

  // Failure is terminal, but should not overwrite an already
  // delivered or read message.
  if (incomingStatus === "FAILED") {
    return (
      currentStatus === "ACCEPTED" ||
      currentStatus === "SENT" ||
      currentStatus === "UNKNOWN"
    );
  }

  const currentPriority =
    STATUS_PRIORITY[currentStatus] ?? -1;

  const incomingPriority =
    STATUS_PRIORITY[incomingStatus] ?? -1;

  return incomingPriority > currentPriority;
}

/**
 * Persist a webhook event and update its corresponding message.
 *
 * Unique event IDs make repeated callbacks idempotent.
 */
async function persistEvent(event) {
  const eventId = createEventId(
    event.phoneNumberId,
    event.eventType,
    event.eventPayload
  );

  await prisma.$transaction(async (tx) => {
    // Store each Meta callback once. The unique eventId makes webhook retries idempotent.
    await tx.whatsAppWebhookEvent.create({
      data: {
        eventId,
        eventType: event.eventType,
        phoneNumberId: event.phoneNumberId,
        senderPhone: event.message.direction === "INBOUND"
          ? event.message.fromPhone
          : event.message.toPhone,
        messageId: event.message.waMessageId,
        payload: event.eventPayload,
        processedAt: new Date(),
      },
    });

    const existing = await tx.whatsAppMessage.findUnique({
      where: {
        waMessageId: event.message.waMessageId,
      },
    });

    // First event received for this message.
    if (!existing) {
      await tx.whatsAppMessage.create({
        data: event.message,
      });

      return;
    }

    // Never overwrite inbound messages with outbound status data.
    if (existing.direction !== event.message.direction) {
      logger.warn(
        {
          messageId: event.message.waMessageId,
          existingDirection: existing.direction,
          incomingDirection: event.message.direction,
        },
        "WhatsApp message direction mismatch"
      );

      return;
    }

    // Incoming message duplicates must not overwrite existing content.
    if (event.message.direction === "INBOUND") {
      const command = String(event.message.text || "").trim().toUpperCase();

      // Honor standard opt-out keywords received directly from the customer.
      if (
        event.message.fromPhone &&
        ["STOP", "STOPALL", "UNSUBSCRIBE", "CANCEL", "END", "QUIT"].includes(command)
      ) {
        const sender = event.message.fromPhone.replace(/\D/g, "");
        const matchingPhones = [sender, `+${sender}`];

        await tx.user.updateMany({
          where: { phone: { in: matchingPhones } },
          data: {
            whatsappOptIn: false,
            whatsappOptOutAt: new Date(),
          },
        });
      }

      return;
    }

    const updateStatus = shouldUpdateStatus(
      existing.status,
      event.message.status
    );

    if (!updateStatus) {
      return;
    }

    await tx.whatsAppMessage.update({
      where: {
        waMessageId: event.message.waMessageId,
      },

      data: {
        status: event.message.status,

        messageTimestamp:
          event.message.messageTimestamp ||
          existing.messageTimestamp,

        failureDetails:
          event.message.failureDetails ?? null,

        payload: event.message.payload,
      },
    });
  });
}

/**
 * Validate Meta's request signature.
 */
function verifySignature(req) {
  const signature = req.get("x-hub-signature-256");

  if (!env.META_APP_SECRET || !signature) {
    return false;
  }

  if (!/^sha256=[a-f0-9]{64}$/i.test(signature)) {
    return false;
  }

  const expected = crypto
    .createHmac("sha256", env.META_APP_SECRET)
    .update(req.body)
    .digest();

  const received = Buffer.from(
    signature.slice("sha256=".length),
    "hex"
  );

  return (
    expected.length === received.length &&
    crypto.timingSafeEqual(expected, received)
  );
}

/**
 * Receive WhatsApp webhook events.
 */
export async function receiveWhatsAppWebhook(req, res) {
  if (!env.META_APP_SECRET) {
    logger.error("META_APP_SECRET is not configured.");
    return res.sendStatus(500);
  }

  if (!Buffer.isBuffer(req.body)) {
    logger.warn("WhatsApp webhook received an invalid body.");
    return res.sendStatus(400);
  }

  if (!verifySignature(req)) {
    logger.warn(
      "WhatsApp webhook signature validation failed."
    );

    return res.sendStatus(401);
  }

  let body;

  try {
    body = JSON.parse(req.body.toString("utf8"));
  } catch {
    logger.warn("WhatsApp webhook received invalid JSON.");
    return res.sendStatus(400);
  }

  if (body.object !== "whatsapp_business_account") {
    return res.sendStatus(404);
  }

  const events = extractEvents(body);

  try {
    let stored = 0;
    let duplicates = 0;

    for (const event of events) {
      if (!event.message.waMessageId) {
        logger.warn(
          { eventType: event.eventType },
          "Skipping WhatsApp event without a message ID."
        );

        continue;
      }

      try {
        await persistEvent(event);
        stored += 1;
      } catch (error) {
        if (error?.code === "P2002") {
          duplicates += 1;
          continue;
        }

        throw error;
      }
    }

    logger.info(
      {
        received: events.length,
        stored,
        duplicates,
      },
      "WhatsApp webhook events processed."
    );

    return res.sendStatus(200);
  } catch (error) {
    logger.error(
      { err: error },
      "Failed to process WhatsApp webhook events."
    );

    return res.sendStatus(500);
  }
}
