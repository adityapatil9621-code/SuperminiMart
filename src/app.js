import express from "express";
import helmet from "helmet";
import cors from "cors";
import compression from "compression";
import pinoHttp from "pino-http";
import { prisma } from "./config/database.js";
import { redis } from "./config/redis.js";

import { env, allowedOrigins } from "./config/env.js";
import { logger } from "./shared/logger.js";

const app = express();

app.disable("x-powered-by");

app.use(helmet());

app.use(
  cors({
    origin(origin, callback) {
      // Allow requests without an Origin header, such as health checks.
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }

      return callback(new Error("Origin not allowed by CORS"));
    },
    credentials: true,
  })
);

app.use(compression());

app.use(express.json({ limit: "1mb" }));

app.use(
  express.urlencoded({
    extended: true,
    limit: "1mb",
  })
);

app.use(
  pinoHttp({
    logger,
    autoLogging: true,
  })
);

// Liveness check: confirms that the API process is running.
app.get("/api/v1/health/live", (req, res) => {
  res.status(200).json({
    success: true,
    status: "alive",
  });
});

// Temporary readiness check.
// Database and Redis dependency checks will be added in Step 2.
app.get("/api/v1/health/ready", async (req, res) => {
  try {
    await Promise.all([
      prisma.$queryRaw`SELECT 1`,
      redis.ping(),
    ]);

    return res.status(200).json({
      success: true,
      status: "ready",
      dependencies: {
        database: "connected",
        redis: "connected",
      },
    });
  } catch (error) {
    logger.error({ err: error }, "Readiness check failed");

    return res.status(503).json({
      success: false,
      status: "not_ready",
    });
  }
});

// Unknown routes
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: "API route not found",
  });
});

// Central error handler
app.use((err, req, res, next) => {
  logger.error(
    {
      err,
      method: req.method,
      path: req.path,
    },
    "Request failed"
  );

  if (res.headersSent) {
    return next(err);
  }

  res.status(err.status || 500).json({
    success: false,
    message:
      env.NODE_ENV === "production"
        ? "Internal server error"
        : err.message,
  });
});

export default app;