import { NextFunction, Request, Response } from "express";
import { config } from "../config";
import { logger } from "../logger/pino";

export const slowApiLogger = (req: Request, res: Response, next: NextFunction): void => {
  const start = Date.now();

  res.on("finish", () => {
    const duration = Date.now() - start;
    if (duration >= config.SLOW_API_MS) {
      logger.warn({ method: req.method, path: req.originalUrl, duration }, "Slow API request");
    }
  });

  next();
};