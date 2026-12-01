import "server-only";
import { z } from "zod";

const envSchema = z.object({
    NODE_ENV: z
        .enum(["development", "production", "test"])
        .default("development"),

    NEXT_PUBLIC_APP_URL: z.string().url(),
    GOOGLE_CLIENT_ID: z
        .string()
        .optional()
        .or(z.literal("")),

    GOOGLE_CLIENT_SECRET: z
        .string()
        .optional()
        .or(z.literal("")),

    DATABASE_URL: z.string().min(1),
    MONGODB_DB_NAME: z.string().min(1).default("kinzo"),

    AUTH_SECRET: z.string().min(32),
    AUTH_ACCESS_TOKEN_EXPIRES_IN: z.string().default("15m"),
    AUTH_REFRESH_TOKEN_EXPIRES_IN: z.string().default("7d"),

    UPSTASH_REDIS_REST_URL: z
        .string()
        .url()
        .optional()
        .or(z.literal("")),

    UPSTASH_REDIS_REST_TOKEN: z.string().optional(),

    CLOUDINARY_CLOUD_NAME: z.string().optional(),
    CLOUDINARY_API_KEY: z.string().optional(),
    CLOUDINARY_API_SECRET: z.string().optional(),

    SSLCOMMERZ_STORE_ID: z
        .string()
        .optional()
        .or(z.literal("")),

    SSLCOMMERZ_STORE_PASSWORD: z
        .string()
        .optional()
        .or(z.literal("")),

    SSLCOMMERZ_IS_LIVE: z
        .enum(["true", "false"])
        .default("false")
        .transform((value) => value === "true"),
});

const result = envSchema.safeParse(process.env);

if (!result.success) {
    console.error(
        "Environment validation errors:",
        result.error.flatten().fieldErrors
    );

    throw new Error("Environment validation failed");
}

export const env = result.data;
