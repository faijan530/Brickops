import pinoHttp from "pino-http";
import { logger } from "../logger";
import { getRequestContext } from "../logger/request-context";
import { NextFunction, Request, Response } from "express";
import { SKIP_LOG_PATH_PREFIXES } from "../logger/logger.constants";

const pinoHttpMiddleware = pinoHttp({
  logger,
  autoLogging: false,
  customProps: () => {
    const context = getRequestContext();
    return {
      requestId: context?.requestId,
      tenantId: context?.tenantId,
      userId: context?.userId,
      module: "http"
    };
  }
});

const normalizeUserAgent = (rawUserAgent: string | undefined): string | undefined => {
  if (!rawUserAgent) return undefined;

  const browser =
    /Chrome\/\d+/i.exec(rawUserAgent)?.[0].replace("/", " ") ??
    (/Firefox\/\d+/i.exec(rawUserAgent)?.[0].replace("/", " ") ??
      (/Version\/\d+(\.\d+)?/i.test(rawUserAgent) && /Safari/i.test(rawUserAgent) ? "Safari" : "Unknown"));

  let os = "Unknown";
  if (/Windows NT/i.test(rawUserAgent)) os = "Windows";
  else if (/Android/i.test(rawUserAgent)) os = "Android";
  else if (/iPhone|iPad|iOS/i.test(rawUserAgent)) os = "iOS";
  else if (/Mac OS X|macOS/i.test(rawUserAgent)) os = "macOS";
  else if (/Linux/i.test(rawUserAgent)) os = "Linux";

  return `${browser} / ${os}`;
};

const logLevelByResponseTime = (responseTime: number): "info" | "warn" | "error" => {
  if (responseTime > 2000) return "error";
  if (responseTime >= 500) return "warn";
  return "info";
};

const shouldSkipRequestLog = (url: string): boolean =>
  SKIP_LOG_PATH_PREFIXES.some((prefix) => url === prefix || url.startsWith(`${prefix}/`));

export const requestLoggerMiddleware = (req: Request, res: Response, next: NextFunction): void => {
  pinoHttpMiddleware(req, res, () => {
    const start = Date.now();

    res.on("finish", () => {
      if (shouldSkipRequestLog(req.originalUrl)) return;

      const responseTime = Date.now() - start;
      const context = getRequestContext();
      const errorCode = (res.locals?.errorCode as string | undefined) ?? undefined;
      const logPayload = {
        requestId: context?.requestId,
        traceId: context?.traceId,
        spanId: context?.spanId,
        tenantId: context?.tenantId,
        userId: context?.userId,
        method: req.method,
        url: req.originalUrl,
        statusCode: res.statusCode,
        responseTime,
        ip: req.ip,
        module: "http",
        action: "REQUEST_LIFECYCLE",
        userAgent: normalizeUserAgent(req.headers["user-agent"]),
        ...(errorCode ? { errorCode } : {})
      };
      const message = `HTTP ${req.method} ${req.originalUrl} completed`;
      const latencyLevel = logLevelByResponseTime(responseTime);

      if (res.statusCode >= 500) {
        logger.error(logPayload, message);
        return;
      }
      if (res.statusCode >= 400) {
        logger.warn(logPayload, message);
        return;
      }
      if (latencyLevel === "error") {
        logger.error(logPayload, message);
        return;
      }
      if (latencyLevel === "warn") {
        logger.warn(logPayload, message);
        return;
      }
      logger.info(logPayload, message);
    });

    next();
  });
};
