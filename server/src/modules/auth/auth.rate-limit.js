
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
