import { withLogContext } from "./pino";
import { maskIdentifier } from "./logger.constants";

export const securityLogger = {
  failedLogin: (identifier: string, metadata?: Record<string, unknown>): void => {
    withLogContext("security", "FAILED_LOGIN").warn(
      {
        category: "auth",
        severity: "warn",
        reason: String(metadata?.reason ?? "INVALID_CREDENTIALS"),
        ip: metadata?.ipAddress,
        identifier: maskIdentifier(identifier),
        module: "security",
        action: "FAILED_LOGIN"
      },
      "Security event: failed login"
    );
  },
  permissionDenied: (metadata?: Record<string, unknown>): void => {
    withLogContext("security", "PERMISSION_DENIED").warn(
      {
        category: "authorization",
        severity: "warn",
        reason: String(metadata?.reason ?? "ROLE_MISMATCH"),
        ip: metadata?.ip,
        module: "security",
        action: "PERMISSION_DENIED"
      },
      "Security event: permission denied"
    );
  },
  invalidJwt: (metadata?: Record<string, unknown>): void => {
    withLogContext("security", "INVALID_TOKEN").warn(
      {
        category: "auth",
        severity: "warn",
        reason: String(metadata?.reason ?? "TOKEN_INVALID"),
        ip: metadata?.ip,
        module: "security",
        action: "INVALID_TOKEN"
      },
      "Security event: invalid token"
    );
  },
  rateLimited: (metadata?: Record<string, unknown>): void => {
    withLogContext("security", "RATE_LIMIT_TRIGGERED").warn(
      {
        category: "abuse",
        severity: "warn",
        reason: String(metadata?.reason ?? "RATE_LIMIT_EXCEEDED"),
        ip: metadata?.ip,
        limiter: metadata?.limiter,
        method: metadata?.method,
        path: metadata?.path,
        limit: metadata?.limit,
        windowMinutes: metadata?.windowMinutes,
        module: "security",
        action: "RATE_LIMIT_TRIGGERED"
      },
      "Security event: rate limit triggered"
    );
  },
  suspiciousActivity: (message: string, metadata?: Record<string, unknown>): void => {
    withLogContext("security", "SUSPICIOUS_ACTIVITY").error(
      {
        category: "abuse",
        severity: "error",
        reason: String(metadata?.reason ?? "ANOMALY_DETECTED"),
        ip: metadata?.ip,
        module: "security",
        action: "SUSPICIOUS_ACTIVITY"
      },
      message
    );
  }
};
