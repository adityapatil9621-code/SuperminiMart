
import { z } from "zod";
import {
  getPushPublicKey,
  savePushSubscription,
  removePushSubscription,
} from "./push.service.js";

const subscribeSchema = z.object({
  endpoint: z.string().url().max(2048).refine(
    (value) => value.startsWith("https://"),
    "Push endpoint must use HTTPS"
  ),
  keys: z.object({
    p256dh: z.string().min(20).max(200),
    auth: z.string().min(10).max(100),
  }),
});

const unsubscribeSchema = z.object({
  endpoint: z.string().url().max(2048).refine(
    (value) => value.startsWith("https://"),
    "Push endpoint must use HTTPS"
  ),
});

export function publicKey(req, res) {
  return res.json({
    success: true,
    data: {
      publicKey: getPushPublicKey(),
    },
  });
}

export async function subscribe(req, res, next) {
  try {
    const parsed = subscribeSchema.safeParse(req.body);

    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: "Invalid push subscription.",
        errors: parsed.error.flatten(),
      });
    }

    const subscription = await savePushSubscription(
      req.user.id,
      parsed.data,
      req.get("user-agent")
    );

    return res.status(201).json({
      success: true,
      message: "Push notifications enabled.",
      data: subscription,
    });
  } catch (error) {
    return next(error);
  }
}

export async function unsubscribe(req, res, next) {
  try {
    const parsed = unsubscribeSchema.safeParse(req.body);

    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: "Invalid push subscription endpoint.",
      });
    }

    await removePushSubscription(req.user.id, parsed.data.endpoint);

    return res.json({
      success: true,
      message: "Push notifications disabled.",
    });
  } catch (error) {
    return next(error);
  }
}
