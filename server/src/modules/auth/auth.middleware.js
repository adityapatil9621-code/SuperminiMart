import { findSession } from "./auth.service.js";

export async function requireAuth(req, res, next) {
  res.setHeader("Cache-Control", "no-store");
  try {
    const token = req.cookies?.smm_session;

    if (!token) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    const session = await findSession(token);

    if (!session) {
      res.clearCookie("smm_session", {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
      });

      return res.status(401).json({
        success: false,
        message: "Session expired or invalid",
      });
    }

    req.user = session.user;
    req.authSession = session;

    next();
  } catch (error) {
    next(error);
  }
}

export function requireAdmin(req, res, next) {
  res.setHeader("Cache-Control", "no-store");
  if (!req.user) {
    return res.status(401).json({
      success: false,
      message: "Authentication required",
    });
  }

  if (req.user.role !== "ADMIN") {
    return res.status(403).json({
      success: false,
      message: "Admin access required",
    });
  }

  next();
}