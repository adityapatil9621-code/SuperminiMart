
import { Router } from "express";
import { requireAuth } from "../auth/auth.middleware.js";
import {
  publicKey,
  subscribe,
  unsubscribe,
} from "./notification.controller.js";

const router = Router();

// Public VAPID key is safe to expose.
router.get("/public-key", publicKey);

// Subscription changes require an authenticated customer.
router.post("/subscribe", requireAuth, subscribe);
router.delete("/subscribe", requireAuth, unsubscribe);

export default router;
