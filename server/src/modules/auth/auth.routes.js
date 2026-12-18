
import { Router } from "express";


import {
  createSession,
  getCurrentUser,
  logout,
  getSessions,
  revokeDeviceSession,
  requestOtp,
  verifyPhoneOtp,
  updateCurrentUser,
} from "./auth.controller.js";


import { requireAuth } from "./auth.middleware.js";
import {
  authSessionLimiter,
  otpRequestLimiter,
  otpVerifyLimiter,
} from "./auth.rate-limit.js";
function validateSessionId(req, res, next) {
  const isUuid =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
      .test(req.params.id);

  if (!isUuid) {
    return res.status(400).json({
      success: false,
      message: "Invalid session ID",
    });
  }

  next();
}
const router = Router();

// Firebase session creation
router.post("/session", authSessionLimiter, createSession);

// Current customer
router.get("/me", requireAuth, getCurrentUser);
router.patch("/me", requireAuth, updateCurrentUser);

// Logout
router.post("/logout", requireAuth, logout);

// Device sessions
router.get("/sessions", requireAuth, getSessions);

// Custom phone OTP authentication
router.post("/otp/request", otpRequestLimiter, requestOtp);
router.post("/otp/verify", otpVerifyLimiter, verifyPhoneOtp);

// Revoke a device session
router.delete(
  "/sessions/:id",
  requireAuth,
  validateSessionId,
  revokeDeviceSession
);

export default router;
