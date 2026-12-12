import http from "node:http";

import app from "./app.js";
import { env } from "./config/env.js";
import { logger } from "./shared/logger.js";

const server = http.createServer(app);

server.listen(env.PORT, () => {
  logger.info(
    `Super Mini Mart API running on port ${env.PORT}`
  );
});

let shuttingDown = false;

function shutdown(signal) {
  if (shuttingDown) return;

  shuttingDown = true;

  logger.info(`${signal} received. Shutting down gracefully.`);

  server.close((error) => {
    if (error) {
      logger.error(error, "Server shutdown failed");
      process.exitCode = 1;
    }

    process.exit();
  });

  setTimeout(() => {
    logger.error("Graceful shutdown timed out");
    process.exit(1);
  }, 10000).unref();
}

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));