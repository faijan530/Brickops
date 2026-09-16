import { createHash } from "node:crypto";
import type { Request } from "express";
import rateLimit from "express-rate-limit";
import { config } from "../config";
import { AppError } from "../exceptions/app-error";
import { securityLogger } from "../logger";
import { errorResponse } from "../../shared/utils/api-response";

type RateLimitPolicy = {
  name: string;
  windowMinutes: number;
  max: number;
  errorCode: string;
  message: string;
  userMessage: string;
  skipSuccessfulRequests?: boolean;
  keyGenerator?: (req: Request) => string;
};

const isAutomatedTestRun =
  config.NODE_ENV === "test" ||
  process.env.NODE_ENV === "test" ||
  (process.env.npm_lifecycle_event ?? "").startsWith("test:") ||
  (process.env.npm_lifecycle_event ?? "").includes("test") ||
  process.argv.some((arg) => arg.includes("test")) ||
  process.execArgv.some((arg) => arg.includes("test"));

const AUTOMATED_TEST_MAX = 100000;

/**
 * Account + client-IP login key without storing the raw login identifier in the
 * limiter store. This prevents one user's failed attempts on shared plant Wi-Fi
 * from temporarily locking out every other account on that same network.
 */
export const loginAccountIpKey = (req: Request): string => {
  const ip = req.ip ?? req.socket.remoteAddress ?? "unknown-ip";
  const rawIdentifier = typeof req.body?.identifier === "string" ? req.body.identifier.trim().toLowerCase() : "unknown-account";
  const accountHash = createHash("sha256").update(rawIdentifier).digest("hex").slice(0, 32);
  return `${ip}:${accountHash}`;
};

/**
 * Recovery endpoints use the same privacy-preserving account+IP principle as
 * login, but are keyed by the submitted mobile number and use separate buckets.
 */
export const passwordRecoveryAccountIpKey = (req: Request): string => {
  const ip = req.ip ?? req.socket.remoteAddress ?? "unknown-ip";
  const rawMobile = typeof req.body?.mobile === "string" ? req.body.mobile.trim() : "unknown-account";
  const accountHash = createHash("sha256").update(rawMobile).digest("hex").slice(0, 32);
  return `${ip}:${accountHash}`;
};

/**
 * Shared BrickOps rate-limit builder.
 *
 * Normal automated suites use a deliberately high ceiling so existing regression
 * tests are not coupled to production traffic policy. Focused limiter tests can
 * pass `false` as the second argument to exercise the real supplied limit.
 */
export const createBrickOpsRateLimiter = (policy: RateLimitPolicy, respectAutomatedTestMode = true) => {
  const effectiveMax = respectAutomatedTestMode && isAutomatedTestRun ? AUTOMATED_TEST_MAX : policy.max;

  return rateLimit({
    windowMs: policy.windowMinutes * 60 * 1000,
    max: effectiveMax,
    standardHeaders: true,
    legacyHeaders: false,
    skipSuccessfulRequests: policy.skipSuccessfulRequests ?? false,
    ...(policy.keyGenerator ? { keyGenerator: policy.keyGenerator } : {}),
    handler: (req, res) => {
      res.locals.errorCode = policy.errorCode;
      securityLogger.rateLimited({
        limiter: policy.name,
        path: req.originalUrl,
        method: req.method,
        ip: req.ip,
        limit: effectiveMax,
        windowMinutes: policy.windowMinutes
      });
      errorResponse(
        res,
        new AppError(policy.message, 429, policy.errorCode, {
          userMessage: policy.userMessage
        })
      );
    }
  });
};

/**
 * High, per-real-client-IP emergency ceiling. This is intentionally generous:
 * it protects Node/PostgreSQL from runaway clients without acting as a normal
 * ERP usage quota.
 */
export const emergencyApiRateLimiter = createBrickOpsRateLimiter({
  name: "GENERAL_EMERGENCY_IP",
  windowMinutes: config.RATE_LIMIT_EMERGENCY_WINDOW_MINUTES,
  max: config.RATE_LIMIT_EMERGENCY_MAX,
  errorCode: "RATE_LIMITED",
  message: "Too many requests",
  userMessage: "Too many requests from this network. Please try again shortly."
});

/**
 * Razorpay/provider callbacks must never compete with normal browser traffic.
 * Signature verification and webhook idempotency remain the primary security
 * controls; this separate high ceiling is only a resource-abuse guardrail.
 */
export const webhookRateLimiter = createBrickOpsRateLimiter({
  name: "PAYMENT_WEBHOOK_IP",
  windowMinutes: config.RATE_LIMIT_WEBHOOK_WINDOW_MINUTES,
  max: config.RATE_LIMIT_WEBHOOK_MAX,
  errorCode: "WEBHOOK_RATE_LIMITED",
  message: "Too many webhook requests",
  userMessage: "Too many webhook requests."
});

/**
 * Only failed login attempts consume the strict allowance. The bucket is scoped
 * by account + client IP, so unrelated users on the same plant network do not
 * compete with each other. Successful logins are removed from the counter.
 */
export const loginRateLimiter = createBrickOpsRateLimiter({
  name: "AUTH_LOGIN_FAILURE_ACCOUNT_IP",
  windowMinutes: config.RATE_LIMIT_LOGIN_WINDOW_MINUTES,
  max: config.RATE_LIMIT_LOGIN_MAX,
  errorCode: "AUTH_LOGIN_RATE_LIMITED",
  message: "Too many failed login attempts",
  userMessage: "Too many failed login attempts. Please try again later.",
  skipSuccessfulRequests: true,
  keyGenerator: loginAccountIpKey
});

export const registerRateLimiter = createBrickOpsRateLimiter({
  name: "AUTH_REGISTER_IP",
  windowMinutes: config.RATE_LIMIT_REGISTER_WINDOW_MINUTES,
  max: config.RATE_LIMIT_REGISTER_MAX,
  errorCode: "AUTH_REGISTER_RATE_LIMITED",
  message: "Too many registration attempts",
  userMessage: "Too many registration attempts. Please try again later."
});

export const refreshRateLimiter = createBrickOpsRateLimiter({
  name: "AUTH_REFRESH_IP",
  windowMinutes: config.RATE_LIMIT_REFRESH_WINDOW_MINUTES,
  max: config.RATE_LIMIT_REFRESH_MAX,
  errorCode: "AUTH_REFRESH_RATE_LIMITED",
  message: "Too many refresh requests",
  userMessage: "Too many session refresh requests. Please try again shortly."
});

export const forgotPasswordRateLimiter = createBrickOpsRateLimiter({
  name: "AUTH_PASSWORD_RECOVERY_REQUEST_ACCOUNT_IP",
  windowMinutes: config.RATE_LIMIT_PASSWORD_RECOVERY_REQUEST_WINDOW_MINUTES,
  max: config.RATE_LIMIT_PASSWORD_RECOVERY_REQUEST_MAX,
  errorCode: "PASSWORD_RECOVERY_RATE_LIMITED",
  message: "Too many password recovery requests",
  userMessage: "Too many password recovery requests. Please try again later.",
  keyGenerator: passwordRecoveryAccountIpKey
});

export const resetPasswordRateLimiter = createBrickOpsRateLimiter({
  name: "AUTH_PASSWORD_RECOVERY_RESET_ACCOUNT_IP",
  windowMinutes: config.RATE_LIMIT_PASSWORD_RECOVERY_RESET_WINDOW_MINUTES,
  max: config.RATE_LIMIT_PASSWORD_RECOVERY_RESET_MAX,
  errorCode: "PASSWORD_RECOVERY_RESET_RATE_LIMITED",
  message: "Too many password reset attempts",
  userMessage: "Too many password reset attempts. Please try again later.",
  keyGenerator: passwordRecoveryAccountIpKey
});

export const publicLeadRateLimiter = createBrickOpsRateLimiter({
  name: "PUBLIC_LEAD_IP",
  windowMinutes: config.RATE_LIMIT_PUBLIC_LEAD_WINDOW_MINUTES,
  max: config.RATE_LIMIT_PUBLIC_LEAD_MAX,
  errorCode: "PUBLIC_LEAD_RATE_LIMITED",
  message: "Too many demo requests",
  userMessage: "Too many requests. Please try again later."
});

/**
 * PDF/export generation is materially more expensive than ordinary CRUD reads.
 * It therefore receives its own conservative bucket after authentication.
 */
export const exportRateLimiter = createBrickOpsRateLimiter({
  name: "REPORT_EXPORT_IP",
  windowMinutes: config.RATE_LIMIT_EXPORT_WINDOW_MINUTES,
  max: config.RATE_LIMIT_EXPORT_MAX,
  errorCode: "REPORT_EXPORT_RATE_LIMITED",
  message: "Too many export requests",
  userMessage: "Too many export requests. Please try again shortly."
});
