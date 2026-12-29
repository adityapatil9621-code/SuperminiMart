
import express from "express";
import helmet from "helmet";
import checkoutRoutes from "./modules/checkout/checkout.routes.js";
import cors from "cors";
import compression from "compression";
import cookieParser from "cookie-parser";
import pinoHttp from "pino-http";
import notificationRoutes from "./modules/notifications/notification.routes.js";
import categoryRoutes from "./modules/categories/category.routes.js";
import productRoutes from "./modules/products/product.routes.js";
import { prisma } from "./config/database.js";
import { redis } from "./config/redis.js";
import { env, allowedOrigins } from "./config/env.js";
import { logger } from "./shared/logger.js";
import { requireSameOrigin } from "./shared/same-origin.middleware.js";
import authRoutes from "./modules/auth/auth.routes.js";
import uploadRoutes from "./modules/uploads/upload.routes.js";
import addressRoutes from "./modules/addresses/address.routes.js";
import cartRoutes from "./modules/cart/cart.routes.js";
import adminRoutes from "./modules/admin/admin.routes.js";
import whatsappWebhookRoutes from "./modules/notifications/whatsapp.webhook.routes.js";
const app = express();

// Security
app.disable("x-powered-by");

if (env.NODE_ENV === "production") {
  app.set("trust proxy", 1);
}

app.use(helmet());

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) {
         return callback(null, true);
      }

      const error = new Error("Origin not allowed by CORS");
      error.status = 403;

      return callback(error);
    },
    credentials: true,
  })
);

// Request processing
// Request processing
app.use(compression());

app.use(
  pinoHttp({
    logger,
    autoLogging: true,
  })
);

// WhatsApp webhook must be registered before express.json()
// so that the raw request body remains available for signature validation.
app.use(
  "/api/v1/webhooks/whatsapp",
  whatsappWebhookRoutes
);

app.use(express.json({ limit: "1mb" }));

app.use(
  express.urlencoded({
    extended: true,
    limit: "1mb",
  })
);

app.use(cookieParser());

app.use("/api/v1", requireSameOrigin);
// Health checks
app.get("/api/v1/health/live", (req, res) => {
  res.status(200).json({
    success: true,
    status: "alive",
  });
});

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

// Authentication
app.use("/api/v1/auth", authRoutes);

// Addresses
app.use("/api/v1/addresses", addressRoutes);
// Categories
app.use("/api/v1/categories", categoryRoutes);
app.use("/api/v1/cart", cartRoutes);
// Products
app.use("/api/v1/products", productRoutes);
app.use("/api/v1/checkout", checkoutRoutes);

// Notifications
app.use("/api/v1/notifications", notificationRoutes);
// Uploads
app.use("/api/v1/uploads", uploadRoutes);
app.use("/api/v1/admin", adminRoutes);
app.use("/api/v1/whatsapp/webhook", whatsappWebhookRoutes);
// Unknown routes — must remain last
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

  const statusCode =
     Number.isInteger(err.status) &&
     err.status >= 400 &&
     err.status < 500
       ? err.status
       : 500;

  res.status(statusCode).json({
     success: false,
     message:
    statusCode !== 500 || env.NODE_ENV !== "production"
      ? err.message
      : "Internal server error",
  });
});

export default app;
