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
  SUBSCRIPTION_TRIAL_MAX_EXTENSION_DAYS: z.coerce.number().int().min(0).max(365).default(30),

  // Self-serve SaaS billing. `stub` is deterministic for local/unit/integration tests only;
  // BillingProviderFactory refuses it in production.
  BILLING_PROVIDER: z.enum(["stub", "razorpay"]).default("stub"),
  BILLING_CHECKOUT_TTL_MINUTES: z.coerce.number().int().min(5).max(180).default(30),
  BILLING_GST_RATE_BPS: z.coerce.number().int().min(0).max(10000).default(0),
  BILLING_SELLER_LEGAL_NAME: z.string().min(2).default("JASIQ Labs Private Limited"),
  BILLING_SELLER_GSTIN: z.string().regex(/^[0-9A-Z]{15}$/).optional(),
  BILLING_SELLER_ADDRESS: z.string().max(500).optional(),
  BILLING_SELLER_STATE: z.string().max(120).optional(),
  BILLING_SELLER_STATE_CODE: z.string().regex(/^\d{2}$/).optional(),
  BILLING_SELLER_SUPPORT_EMAIL: z.string().email().optional(),
  BILLING_INVOICE_PREFIX: z.string().regex(/^[A-Z0-9-]{2,20}$/).default("BOPS-INV"),
  BILLING_RECEIPT_PREFIX: z.string().regex(/^[A-Z0-9-]{2,20}$/).default("BOPS-REC"),
  BILLING_PAYMENT_PREFIX: z.string().regex(/^[A-Z0-9-]{2,20}$/).default("BOPS-PAY"),

  RAZORPAY_MODE: z.enum(["test", "live"]).default("test"),
  RAZORPAY_KEY_ID_TEST: z.string().min(4).optional(),
  RAZORPAY_KEY_SECRET_TEST: z.string().min(8).optional(),
  RAZORPAY_WEBHOOK_SECRET_TEST: z.string().min(8).optional(),
  RAZORPAY_KEY_ID_LIVE: z.string().min(4).optional(),
  RAZORPAY_KEY_SECRET_LIVE: z.string().min(8).optional(),
  RAZORPAY_WEBHOOK_SECRET_LIVE: z.string().min(8).optional(),
  RAZORPAY_API_BASE: z.string().url().default("https://api.razorpay.com")
});

export type AppConfig = z.infer<typeof envSchema>;

export const loadEnv = (): AppConfig => {
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    throw new Error(`Environment validation failed: ${parsed.error.message}`);
  }
  return parsed.data;
};
