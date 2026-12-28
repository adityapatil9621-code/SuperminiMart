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

  DATABASE_URL: z.string().min(1),
  REDIS_URL: z.string().min(1),

  FIREBASE_PROJECT_ID: z.string().min(1),
  CLOUDINARY_CLOUD_NAME: z.string().min(1),
  CLOUDINARY_API_KEY: z.string().min(1),
  CLOUDINARY_API_SECRET: z.string().min(1),
  OTP_HASH_SECRET: z.string().min(32),

  GOOGLE_APPLICATION_CREDENTIALS: z.string().optional(),
  VAPID_PUBLIC_KEY: z.string().min(1),
  VAPID_PRIVATE_KEY: z.string().min(1),
  VAPID_SUBJECT: z.string().refine(
     (value) =>
        value.startsWith("mailto:") ||
        value.startsWith("https://"),
      "VAPID_SUBJECT must be a mailto: address or HTTPS URL"
   ),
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