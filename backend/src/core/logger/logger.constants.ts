export const LOGGER_SERVICE_NAME = "brickops-backend";
export const REQUEST_ID_HEADER = "x-request-id";
export const TRACE_ID_HEADER = "x-trace-id";
export const SPAN_ID_HEADER = "x-span-id";
export const RESPONSE_TIME_WARN_MS = 500;

export const SKIP_LOG_PATH_PREFIXES = ["/health", "/favicon", "/_next", "/static"] as const;

export const LOG_REDACT_PATHS = [
  "req.headers.authorization",
  "req.headers.cookie",
  "req.headers['x-api-key']",
  "req.headers['x-access-token']",
  "req.body.password",
  "req.body.newPassword",
  "req.body.code",
  "req.body.otp",
  "req.body.recoveryCode",
  "req.body.temporaryRecoveryCode",
  "req.body.refreshToken",
  "req.body.token",
  "res.headers['set-cookie']"
] as const;

export const maskEmail = (input: string): string => {
  const [user, domain] = input.split("@");
  if (!user || !domain) return "[REDACTED]";
  return `${user.charAt(0)}***@${domain}`;
};

export const maskIdentifier = (input: string): string => {
  if (input.includes("@")) return maskEmail(input);
  if (input.length <= 4) return "****";
  return `${input.slice(0, 2)}***${input.slice(-2)}`;
};
