import { z } from "zod";

const booleanFromEnv = (defaultValue: "true" | "false") =>
  z
    .enum(["true", "false"])
    .default(defaultValue)
    .transform((value) => value === "true");

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(4000),
  DATABASE_URL: z.string().min(1),
  CORS_ORIGIN: z.string().min(1),
  JWT_ACCESS_SECRET: z.string().min(24),
  JWT_REFRESH_SECRET: z.string().min(24),
  JWT_ACCESS_EXPIRES_IN: z.string().default("15m"),
  JWT_REFRESH_EXPIRES_IN: z.string().default("7d"),
  BCRYPT_SALT_ROUNDS: z.coerce.number().int().min(10).max(15).default(12),
  SLOW_API_MS: z.coerce.number().int().positive().default(500),

  // Separate platform-admin trust boundary. Optional at process startup so existing tenant
  // workloads are not bricked by a missing new secret; platform-admin auth fails closed
  // until these are configured.
  PLATFORM_ADMIN_JWT_ACCESS_SECRET: z.string().min(32).optional(),
  PLATFORM_ADMIN_JWT_REFRESH_SECRET: z.string().min(32).optional(),
  PLATFORM_ADMIN_JWT_ACCESS_EXPIRES_IN: z.string().default("10m"),
  PLATFORM_ADMIN_JWT_REFRESH_EXPIRES_IN: z.string().default("12h"),
  PLATFORM_ADMIN_MFA_ENCRYPTION_KEY: z.string().min(32).optional(),
  PLATFORM_ADMIN_REQUIRE_MFA: booleanFromEnv("false"),

  SUBSCRIPTION_ENFORCEMENT_ENABLED: booleanFromEnv("true"),
  SUBSCRIPTION_GRACE_DAYS: z.coerce.number().int().min(0).max(90).default(7),
  SUBSCRIPTION_TRIAL_MAX_EXTENSION_DAYS: z.coerce.number().int().min(0).max(365).default(30)
});

export type AppConfig = z.infer<typeof envSchema>;

export const loadEnv = (): AppConfig => {
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    throw new Error(`Environment validation failed: ${parsed.error.message}`);
  }
  return parsed.data;
};
