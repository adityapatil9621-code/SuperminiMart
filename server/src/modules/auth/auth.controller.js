
import { prisma } from "../../config/database.js";
import { env } from "../../config/env.js";
import {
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
