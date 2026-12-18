
import { rateLimit } from "express-rate-limit";
import { RedisStore } from "rate-limit-redis";

import { redis } from "../../config/redis.js";



export const authSessionLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,

  // Maximum 10 requests per IP in 15 minutes.
  limit: 10,

  standardHeaders: "draft-8",
  legacyHeaders: false,

  // Store rate-limit counters in Redis.
  store: new RedisStore({
    sendCommand: (...args) => redis.call(...args),
    prefix: "smm:rl:auth-session:",
  }),

  // Do not silently bypass rate limiting if Redis fails.
  passOnStoreError: false,

  handler: (req, res) => {
    res.setHeader("Cache-Control", "no-store");

    return res.status(429).json({
      success: false,
      message: "Too many authentication attempts. Please try again later.",
      retryAfterSeconds: 15 * 60,
    });
  },
});
export const otpRequestLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: "draft-8",
  legacyHeaders: false,

  store: new RedisStore({
    sendCommand: (...args) => redis.call(...args),
    prefix: "smm:rl:otp-request:",
  }),

  passOnStoreError: false,

  handler: (req, res) => {
    res.setHeader("Cache-Control", "no-store");

    return res.status(429).json({
      success: false,
      message: "Too many OTP requests. Please try again later.",
      retryAfterSeconds: 900,
    });
  },
});

export const otpVerifyLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,

  store: new RedisStore({
    sendCommand: (...args) => redis.call(...args),
    prefix: "smm:rl:otp-verify:",
  }),

  passOnStoreError: false,

  handler: (req, res) => {
    res.setHeader("Cache-Control", "no-store");

    return res.status(429).json({
      success: false,
      message: "Too many verification attempts. Please try again later.",
      retryAfterSeconds: 900,
    });
  },
});