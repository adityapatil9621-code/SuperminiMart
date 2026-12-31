
import "dotenv/config";
import { z } from "zod";

const envSchema = z
  .object({
    NODE_ENV: z
      .enum(["development", "production", "test"])
      .default("development"),

    PORT: z.coerce.number().int().positive().default(8000),

    CLIENT_ORIGINS: z
      .string()
      .default("http://localhost:5173"),

    DATABASE_URL: z.string().min(1),
    REDIS_URL: z.string().min(1),

    ELASTICSEARCH_ENABLED: z.enum(["true", "false"]).default("false").transform((value) => value === "true"),
    ELASTICSEARCH_URL: z.string().url().optional(),
    ELASTICSEARCH_API_KEY: z.string().optional(),

    FIREBASE_PROJECT_ID: z.string().min(1),
    CLOUDINARY_CLOUD_NAME: z.string().min(1),
    CLOUDINARY_API_KEY: z.string().min(1),
    CLOUDINARY_API_SECRET: z.string().min(1),
    OTP_HASH_SECRET: z.string().min(32),

    // WhatsApp Cloud API configuration
    WHATSAPP_ENABLED: z
      .enum(["true", "false"])
      .default("false")
      .transform((value) => value === "true"),

    WHATSAPP_PHONE_NUMBER_ID: z.string().optional(),
    WHATSAPP_ACCESS_TOKEN: z.string().optional(),

    WHATSAPP_API_VERSION: z
      .string()
      .regex(/^v\d+\.\d+$/)
      .optional(),

    WHATSAPP_VERIFY_TOKEN: z.string().optional(),
    META_APP_SECRET: z.string().optional(),

    // Existing Google and Push Notification configuration
    GOOGLE_APPLICATION_CREDENTIALS: z.string().optional(),

    VAPID_PUBLIC_KEY: z.string().min(1),
    VAPID_PRIVATE_KEY: z.string().min(1),
    WHATSAPP_AUTH_OTP_TEMPLATE: z
      .string()
      .default("super_mini_mart_login_otp"),
    WHATSAPP_AUTH_OTP_LANGUAGE: z
      .string()
      .default("en"),

    VAPID_SUBJECT: z.string().refine(
      (value) =>
        value.startsWith("mailto:") ||
        value.startsWith("https://"),
      "VAPID_SUBJECT must be a mailto: address or HTTPS URL"
    ),
  })
  .superRefine((value, ctx) => {
    if (value.ELASTICSEARCH_ENABLED && !value.ELASTICSEARCH_URL) {
      ctx.addIssue({ code: "custom", path: ["ELASTICSEARCH_URL"], message: "ELASTICSEARCH_URL is required when Elasticsearch is enabled." });
    }

    if (!value.WHATSAPP_ENABLED) return;

    const requiredFields = [
      "WHATSAPP_PHONE_NUMBER_ID",
      "WHATSAPP_ACCESS_TOKEN",
      "WHATSAPP_API_VERSION",
    ];

    for (const field of requiredFields) {
      if (!value[field]?.trim()) {
        ctx.addIssue({
          code: "custom",
          path: [field],
          message: `${field} is required when WhatsApp is enabled.`,
        });
      }
    }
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
