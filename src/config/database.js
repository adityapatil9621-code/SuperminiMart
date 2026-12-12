import { PrismaClient } from "../generated/prisma/client.js";
import { logger } from "../shared/logger.js";

export const prisma = new PrismaClient({
  log:
    process.env.NODE_ENV === "development"
      ? ["warn", "error"]
      : ["error"],
});

export async function connectDatabase() {
  await prisma.$connect();
  await prisma.$queryRaw`SELECT 1`;
  logger.info("PostgreSQL connected successfully");
}

export async function disconnectDatabase() {
  await prisma.$disconnect();
}