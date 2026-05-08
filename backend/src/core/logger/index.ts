/**
 * Developer logging guidelines:
 * - Always prefer structured logs with `metadata` over string concatenation.
 * - Never log secrets/tokens/passwords; rely on pino redaction paths.
 * - Use `withLogContext(module, action)` inside services/middleware for consistent observability.
 * - Keep user/tenant tracing in request context, not manual parameter threading.
 */
export { logger, withLogContext } from "./pino";
export { auditLogger } from "./audit.logger";
export { securityLogger } from "./security.logger";
export { performanceLogger } from "./performance.logger";
export { applicationLogger } from "./application.logger";
export { errorLogger } from "./error.logger";
export { getRequestContext, runWithRequestContext, updateRequestContext } from "./request-context";
export { REQUEST_ID_HEADER, TRACE_ID_HEADER, SPAN_ID_HEADER } from "./logger.constants";
