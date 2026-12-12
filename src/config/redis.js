import Redis from "ioredis";
import { logger } from "../shared/logger.js";
import { env } from "./env.js";

export const redis = new Redis(env.REDIS_URL, {
  lazyConnect: true,
  maxRetriesPerRequest: null,
  enableReadyCheck: true,
  retryStrategy(times) {
    return Math.min(times * 500, 5000);
  },
});

redis.on("connect", () => {
  logger.info("Redis connection established");
});

redis.on("error", (error) => {
  logger.error({ err: error }, "Redis connection error");
});

export async function connectRedis() {
  if (redis.status === "wait") {
    await redis.connect();
  }

  await redis.ping();
  logger.info("Redis connected successfully");
}

export async function disconnectRedis() {
  if (redis.status !== "end") {
    await redis.quit();
  }
}