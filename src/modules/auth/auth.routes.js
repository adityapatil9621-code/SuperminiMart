import { Router } from "express";

import {
  createSession,
  getCurrentUser,
  logout,
  getSessions,
  revokeDeviceSession,
} from "./auth.controller.js";

import { requireAuth } from "./auth.middleware.js";

const router = Router();

router.post("/session", createSession);

router.get("/me", requireAuth, getCurrentUser);

router.post("/logout", requireAuth, logout);

router.get("/sessions", requireAuth, getSessions);

router.delete("/sessions/:id", requireAuth, revokeDeviceSession);

export default router;