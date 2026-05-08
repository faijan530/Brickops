import pino from "pino";
import { config } from "../config";
import { LOGGER_SERVICE_NAME, LOG_REDACT_PATHS } from "./logger.constants";
import { loggerSerializers } from "./serializers";
import { buildLoggerTransport } from "./transports";
import { getRequestContext } from "./request-context";

const transport = buildLoggerTransport();

export const logger = pino({
  level: config.NODE_ENV === "production" ? "info" : "debug",
  base: {
    service: LOGGER_SERVICE_NAME,
    environment: config.NODE_ENV
  },
  redact: {
    paths: [...LOG_REDACT_PATHS],
    censor: "[REDACTED]"
  },
  serializers: loggerSerializers,
  timestamp: pino.stdTimeFunctions.isoTime,
  transport
});

export const withLogContext = (moduleName: string, action?: string): pino.Logger => {
  const context = getRequestContext();
  return logger.child({
    requestId: context?.requestId,
    traceId: context?.traceId,
    spanId: context?.spanId,
    tenantId: context?.tenantId,
    userId: context?.userId,
    module: moduleName,
    action
  });
};