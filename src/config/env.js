import "dotenv/config";
import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z
    .enum(["development", "production", "test"])
    .default("development"),

  PORT: z.coerce.number().int().positive().default(8000),

  CLIENT_ORIGINS: z
    .string()
    .default("http://localhost:5173"),

  DATABASE_URL: z.string().optional(),

  REDIS_URL: z.string().optional(),

  FIREBASE_PROJECT_ID: z.string().optional(),

  GOOGLE_APPLICATION_CREDENTIALS: z.string().optional(),
});

const result = envSchema.safeParse(process.env);

if (!result.success) {
  console.error("Invalid environment configuration:");
  console.error(result.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = result.data;

export const allowedOrigins = env.CLIENT_ORIGINS
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);