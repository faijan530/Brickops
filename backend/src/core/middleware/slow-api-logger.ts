import { NextFunction, Request, Response } from "express";
import { config } from "../config";
import { performanceLogger } from "../logger";

export const slowApiLogger = (req: Request, res: Response, next: NextFunction): void => {
  const start = Date.now();

  res.on("finish", () => {
    const duration = Date.now() - start;
    if (duration < config.SLOW_API_MS) return;

    performanceLogger.trackApiLatency({
      method: req.method,
      path: req.originalUrl,
      responseTime: duration,
      statusCode: res.statusCode
    });
  });

  next();
};
