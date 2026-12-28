
import { z } from "zod";
import {
  getPushPublicKey,
  savePushSubscription,
  removePushSubscription,
} from "./push.service.js";
import { prisma } from "../../config/database.js";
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

export async function getWhatsAppPreference(req, res, next) {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: {
        whatsappOptIn: true,
        whatsappOptInAt: true,
        whatsappOptOutAt: true,
        whatsappConsentPromptedAt: true,
      },
    });

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    return res.status(200).json({
      success: true,
      data: user,
    });
  } catch (error) {
    return next(error);
  }
}

export async function updateWhatsAppPreference(req, res, next) {
  try {
    const { enabled } = req.body ?? {};

    if (typeof enabled !== "boolean") {
      return res.status(400).json({
        success: false,
        message: "WhatsApp preference must be true or false.",
      });
    }

    const existingUser = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: {
        whatsappOptIn: true,
      },
    });

    if (!existingUser) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    const now = new Date();

    const data = {
      whatsappOptIn: enabled,
      whatsappConsentPromptedAt: now,
    };

    if (enabled) {
      data.whatsappOptInAt = now;
      data.whatsappOptOutAt = null;
    } else if (existingUser.whatsappOptIn) {
      data.whatsappOptOutAt = now;
    }

    const updatedUser = await prisma.user.update({
      where: { id: req.user.id },
      data,
      select: {
        whatsappOptIn: true,
        whatsappOptInAt: true,
        whatsappOptOutAt: true,
        whatsappConsentPromptedAt: true,
      },
    });

    return res.status(200).json({
      success: true,
      message: enabled
        ? "WhatsApp notifications enabled."
        : "WhatsApp notifications declined or disabled.",
      data: updatedUser,
    });
  } catch (error) {
    return next(error);
  }
}