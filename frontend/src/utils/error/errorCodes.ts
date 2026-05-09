export const ERROR_CODES = {
  authExpired: "AUTH_SESSION_EXPIRED",
  networkOffline: "NETWORK_OFFLINE",
  timeout: "REQUEST_TIMEOUT",
  internalError: "INTERNAL_ERROR",
  validation: "VALIDATION_ERROR",
  forbidden: "AUTH_FORBIDDEN",
  unauthorized: "AUTH_UNAUTHORIZED"
} as const;

export type ErrorCode = (typeof ERROR_CODES)[keyof typeof ERROR_CODES] | string;
