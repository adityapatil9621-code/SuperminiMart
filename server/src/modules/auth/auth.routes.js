
import { Router } from "express";

import {
  createSession,
  getCurrentUser,
  logout,
  getSessions,
  revokeDeviceSession,
} from "./auth.controller.js";

import { requireAuth } from "./auth.middleware.js";
import { authSessionLimiter } from "./auth.rate-limit.js";

const router = Router();

// Firebase session creation
router.post("/session", authSessionLimiter, createSession);

// Current customer
router.get("/me", requireAuth, getCurrentUser);

// Logout
router.post("/logout", requireAuth, logout);

// Device sessions
router.get("/sessions", requireAuth, getSessions);

// Revoke a device session
router.delete("/sessions/:id", requireAuth, revokeDeviceSession);

export default router;
