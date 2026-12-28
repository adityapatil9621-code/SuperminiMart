
import { Router } from "express";
import { requireAuth } from "../auth/auth.middleware.js";
import {
  publicKey,
  subscribe,
  unsubscribe,
  getWhatsAppPreference,
  updateWhatsAppPreference,
} from "./notification.controller.js";

const router = Router();

// Public VAPID key is safe to expose.
router.get("/public-key", publicKey);

// Subscription changes require an authenticated customer.
router.post("/subscribe", requireAuth, subscribe);
router.delete("/subscribe", requireAuth, unsubscribe);
router.get(
  "/whatsapp-preference",
  requireAuth,
  getWhatsAppPreference
);

router.put(
  "/whatsapp-preference",
  requireAuth,
  updateWhatsAppPreference
);
export default router;
