
import { createRequire } from "node:module";
import { env } from "../../config/env.js";
import { prisma } from "../../config/database.js";
import { logger } from "../../shared/logger.js";

const require = createRequire(import.meta.url);
const webpush = require("web-push");

webpush.setVapidDetails(
  env.VAPID_SUBJECT,
  env.VAPID_PUBLIC_KEY,
  env.VAPID_PRIVATE_KEY
);

export function getPushPublicKey() {
  return env.VAPID_PUBLIC_KEY;
}

export async function savePushSubscription(userId, subscription, userAgent) {
  const { endpoint, keys } = subscription;

  return prisma.pushSubscription.upsert({
    where: { endpoint },
    create: {
      userId,
      endpoint,
      p256dh: keys.p256dh,
      auth: keys.auth,
      userAgent: userAgent || null,
    },
    update: {
      userId,
      p256dh: keys.p256dh,
      auth: keys.auth,
      userAgent: userAgent || null,
    },
    select: {
      id: true,
      createdAt: true,
    },
  });
}

export async function removePushSubscription(userId, endpoint) {
  return prisma.pushSubscription.deleteMany({
    where: {
      userId,
      endpoint,
    },
  });
}


export async function sendPushToUser(userId, payload) {
  const subscriptions = await prisma.pushSubscription.findMany({
    where: { userId },
  });

  const results = await Promise.allSettled(
    subscriptions.map(async (subscription) => {
      const pushSubscription = {
        endpoint: subscription.endpoint,
        keys: {
          p256dh: subscription.p256dh,
          auth: subscription.auth,
        },
      };

      try {
        await webpush.sendNotification(
          pushSubscription,
          JSON.stringify(payload),
          { TTL: 60 * 60 }
        );

        return "sent";
      } catch (error) {
        if (error.statusCode === 404 || error.statusCode === 410) {
          await prisma.pushSubscription.deleteMany({
            where: { id: subscription.id },
          });

          return "expired";
        }

        throw error;
      }
    })
  );

  let successful = 0;
  let expired = 0;
  let failed = 0;

  for (const result of results) {
    if (result.status === "fulfilled") {
      if (result.value === "sent") successful++;
      if (result.value === "expired") expired++;
    } else {
      failed++;

      logger.error(
        { err: result.reason, userId },
        "Push notification delivery failed"
      );
    }
  }

  return {
    total: subscriptions.length,
    successful,
    expired,
    failed,
  };
}
