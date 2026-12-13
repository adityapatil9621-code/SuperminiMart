import { prisma } from "../../config/database.js";
import {
  createUserSession,
  revokeSession,
} from "./auth.service.js";

const COOKIE_NAME = "smm_session";

const cookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax",
  path: "/",
  maxAge: 7 * 24 * 60 * 60 * 1000,
};

export async function createSession(req, res, next) {
  try {
    const { idToken } = req.body;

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
    if (error.code === "auth/id-token-expired" ||
        error.code === "auth/argument-error" ||
        error.code === "auth/invalid-id-token") {
      return res.status(401).json({
        success: false,
        message: "Invalid or expired Firebase token",
      });
    }

    if (error.code === "P2002") {
      return res.status(409).json({
        success: false,
        message: "This phone number is already linked to another account",
      });
    }

    if (error.message === "USER_DISABLED") {
      return res.status(403).json({
        success: false,
        message: "This account has been disabled",
      });
    }

    next(error);
  }
}

export async function getCurrentUser(req, res) {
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
    next(error);
  }
}

export async function getSessions(req, res, next) {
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
    next(error);
  }
}

export async function revokeDeviceSession(req, res, next) {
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
    next(error);
  }
}