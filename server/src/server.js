
import http from "node:http";

import app from "./app.js";
import { env } from "./config/env.js";
import { rebuildProductIndex } from "./modules/products/product-search.service.js";
import { logger } from "./shared/logger.js";

import {
  connectDatabase,
  disconnectDatabase,
} from "./config/database.js";

import {
  connectRedis,
  disconnectRedis,
} from "./config/redis.js";

import {
  startNotificationWorker,
  stopNotificationWorker,
} from "./modules/notifications/notification.worker.js";
const server = http.createServer(app);

let shuttingDown = false;

async function startServer() {
  try {
    // Connect dependencies before accepting API requests.
    await connectDatabase();
    await connectRedis();
    startNotificationWorker();

    if (env.ELASTICSEARCH_ENABLED) {
      rebuildProductIndex().catch((error) => {
        logger.error({ err: error }, "Initial Elasticsearch product indexing failed; PostgreSQL search fallback remains active");
      });
    }

    server.listen(env.PORT, () => {
      logger.info(`Super Mini Mart API running on port ${env.PORT}`);
    });
  } catch (error) {
    logger.fatal(
      { err: error },
      "Application startup failed"
    );

    await Promise.allSettled([
      disconnectDatabase(),
      disconnectRedis(),
    ]);

    process.exit(1);
  }
}

async function shutdown(signal) {
  if (shuttingDown) return;

  shuttingDown = true;

  logger.info(`${signal}: graceful shutdown started`);
  
  const forceExit = setTimeout(() => {
    logger.error("Graceful shutdown timed out");
    process.exit(1);
  }, 15000);
  stopNotificationWorker(),
  forceExit.unref();

  if (server.listening) {
    server.close(async (error) => {
      if (error) {
        logger.error({ err: error }, "HTTP server shutdown failed");
      }

      await Promise.allSettled([
        disconnectDatabase(),
        disconnectRedis(),
      ]);

      process.exit(error ? 1 : 0);
    });
  } else {
    await Promise.allSettled([
      stopNotificationWorker(),
      disconnectDatabase(),
      disconnectRedis(),
    ]);

    process.exit(0);
  }
}

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));

startServer();
