
import { prisma } from "../../config/database.js";
import { env } from "../../config/env.js";

import {
  activateStagedOtp,
  createOtpChallenge,
  discardStagedOtp,
  releaseOtpRequest,
  reserveOtpRequest,
  stageOtp,
  verifyOtp,
} from "./otp.service.js";
import { sendWhatsAppOtp } from "../notifications/whatsapp.service.js";

import {
  createPhoneUserSession,
  createUserSession,
  revokeSession,
} from "./auth.service.js";

const COOKIE_NAME = "smm_session";

const SESSION_DURATION_MS = 7 * 24 * 60 * 60 * 1000;

const cookieOptions = {
  httpOnly: true,
  secure: env.NODE_ENV === "production",
  sameSite: "lax",
  path: "/",
  maxAge: SESSION_DURATION_MS,
};

function setNoStore(res) {
  res.setHeader("Cache-Control", "no-store");
}

export async function createSession(req, res, next) {
  setNoStore(res);

  try {
    const { idToken } = req.body ?? {};

    if (typeof idToken !== "string" || !idToken.trim()) {
      return res.status(400).json({
        success: false,
        message: "Firebase ID token is required",
      });
    }

    const result = await createUserSession(idToken, {
      userAgent: req.get("user-agent"),
      ipAddress: req.ip,
    });

    res.cookie(COOKIE_NAME, result.token, cookieOptions);

    return res.status(200).json({
      success: true,
      user: result.user,
      expiresAt: result.expiresAt,
    });
  } catch (error) {
    if (
      [
        "auth/id-token-expired",
        "auth/argument-error",
        "auth/invalid-id-token",
        "auth/id-token-revoked",
      ].includes(error.code)
    ) {
      return res.status(401).json({
        success: false,
        message: "Invalid or expired Firebase token",
      });
    }

    if (error.code === "auth/user-disabled" ||
        error.message === "USER_DISABLED") {
      return res.status(403).json({
        success: false,
        message: "This account has been disabled",
      });
    }

    if (error.code === "P2002") {
      return res.status(409).json({
        success: false,
        message: "This phone number is already linked to another account",
      });
    }

    return next(error);
  }
}

export async function getCurrentUser(req, res) {
  setNoStore(res);

  return res.status(200).json({
    success: true,
    user: {
      id: req.user.id,
      phone: req.user.phone,
      name: req.user.name,
      email: req.user.email,
      role: req.user.role,
    },
  });
}

export async function updateCurrentUser(req, res, next) {
  setNoStore(res);

  try {
    const { name, email } = req.body ?? {};

    if (
      typeof name !== "string" ||
      name.trim().length < 2 ||
      name.trim().length > 80
    ) {
      return res.status(400).json({
        success: false,
        message: "Enter your full name (2–80 characters).",
      });
    }

    if (
      typeof email !== "string" ||
      email.trim().length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
    ) {
      return res.status(400).json({
        success: false,
        message: "Enter a valid email address.",
      });
    }

    const updatedUser = await prisma.user.update({
      where: { id: req.user.id },
      data: {
        name: name.trim(),
        email: email.trim().toLowerCase(),
      },
      select: {
        id: true,
        phone: true,
        name: true,
        email: true,
        role: true,
      },
    });

    return res.status(200).json({
      success: true,
      message: "Profile completed successfully.",
      user: updatedUser,
    });
  } catch (error) {
    return next(error);
  }
}

export async function logout(req, res, next) {
  setNoStore(res);

  try {
    const token = req.cookies?.[COOKIE_NAME];

    if (token) {
      await revokeSession(token);
    }

    res.clearCookie(COOKIE_NAME, {
      ...cookieOptions,
      maxAge: undefined,
    });

    return res.status(200).json({
      success: true,
      message: "Logged out successfully",
    });
  } catch (error) {
    return next(error);
  }
}

export async function getSessions(req, res, next) {
  setNoStore(res);

  try {
    const sessions = await prisma.authSession.findMany({
      where: {
        userId: req.user.id,
        revokedAt: null,
        expiresAt: { gt: new Date() },
      },
      select: {
        id: true,
        userAgent: true,
        ipAddress: true,
        createdAt: true,
        expiresAt: true,
      },
      orderBy: { createdAt: "desc" },
    });

    return res.status(200).json({
      success: true,
      sessions,
    });
  } catch (error) {
    return next(error);
  }
}

export async function revokeDeviceSession(req, res, next) {
  setNoStore(res);

  try {
    const result = await prisma.authSession.updateMany({
      where: {
        id: req.params.id,
        userId: req.user.id,
        revokedAt: null,
      },
      data: {
        revokedAt: new Date(),
      },
    });

    if (result.count === 0) {
      return res.status(404).json({
        success: false,
        message: "Active session not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Device session revoked",
    });
  } catch (error) {
    return next(error);
  }
}

export async function requestOtp(req, res, next) {
  setNoStore(res);

  let phone;
  let staged = false;
  let reserved = false;

  try {
    const { phone: submittedPhone } = req.body ?? {};

    if (typeof submittedPhone !== "string") {
      return res.status(400).json({
        success: false,
        message: "A valid phone number is required.",
      });
    }

    const challenge = await createOtpChallenge(submittedPhone);
    phone = challenge.phone;

    reserved = await reserveOtpRequest(phone);
    if (!reserved) {
      return res.status(429).json({
        success: false,
        message: "Please wait 60 seconds before requesting another OTP.",
        retryAfterSeconds: 60,
      });
    }

    await stageOtp(phone, challenge.otp);
    staged = true;

    await sendWhatsAppOtp({
      to: phone,
      otp: challenge.otp,
    });

    // Activate only after Meta accepts the message. A failed delivery
    // therefore does not invalidate a previously issued OTP.
    await activateStagedOtp(phone);
    staged = false;

    return res.status(200).json({
      success: true,
      message: "Verification code sent to your WhatsApp number.",
      expiresIn: challenge.expiresIn,
      resendAfterSeconds: 60,
    });
  } catch (error) {
    if (phone && staged) {
      await discardStagedOtp(phone).catch(() => {});
    }
    if (phone && reserved) {
      await releaseOtpRequest(phone).catch(() => {});
    }

    if (error.message === "INVALID_PHONE") {
      return res.status(400).json({
        success: false,
        message: "Use a valid Indian mobile number with +91.",
      });
    }

    if (error.message === "WHATSAPP_DISABLED") {
      return res.status(503).json({
        success: false,
        message: "WhatsApp OTP delivery is currently unavailable.",
      });
    }

    if (
      error.message === "WHATSAPP_OTP_DELIVERY_FAILED" ||
      error.message === "Could not connect to WhatsApp Cloud API." ||
      error.message === "OTP_STORAGE_FAILED" ||
      error.message === "OTP_STAGE_MISSING"
    ) {
      return res.status(503).json({
        success: false,
        message: "Unable to send a verification code right now. Please try again shortly.",
      });
    }

    return next(error);
  }
}

export async function verifyPhoneOtp(req, res, next) {
  setNoStore(res);

  try {
    const { phone, otp } = req.body ?? {};

    if (
      typeof phone !== "string" ||
      typeof otp !== "string"
    ) {
      return res.status(400).json({
        success: false,
        message: "Phone number and OTP are required.",
      });
    }

    const verification = await verifyOtp(phone, otp);

    if (!verification.verified) {
      return res.status(401).json({
        success: false,
        message: "Invalid or expired OTP.",
      });
    }

    const result = await createPhoneUserSession(phone, {
      userAgent: req.get("user-agent"),
      ipAddress: req.ip,
    });

    res.cookie(COOKIE_NAME, result.token, cookieOptions);

    return res.status(200).json({
      success: true,
      message: "Phone number verified successfully.",
      user: result.user,
      expiresAt: result.expiresAt,
    });
  } catch (error) {
    if (error.message === "INVALID_PHONE") {
      return res.status(400).json({
        success: false,
        message: "Invalid phone number.",
      });
    }

    if (error.message === "USER_DISABLED") {
      return res.status(403).json({
        success: false,
        message: "This account has been disabled.",
      });
    }

    return next(error);
  }
}