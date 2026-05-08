import { NextFunction, Request, Response } from "express";
import { errorLogger } from "../logger";
import { AppError } from "../exceptions/app-error";

const normalizeErrorCode = (err: Error): string => {
  if (err instanceof AppError) {
    if (err.errorCode === "AUTH_INVALID") return "AUTH_LOGIN_FAILED";
    if (err.errorCode === "AUTH_FORBIDDEN") return "PERMISSION_DENIED";
    if (err.errorCode === "TENANT_NOT_FOUND") return "TENANT_NOT_FOUND";
    if (err.errorCode === "VALIDATION_ERROR") return "VALIDATION_ERROR";
    return err.errorCode;
  }

  if (err.name === "SyntaxError") return "VALIDATION_ERROR";
  return "INTERNAL_ERROR";
};

export const errorLoggerMiddleware = (err: Error, req: Request, _res: Response, next: NextFunction): void => {
  const errorCode = normalizeErrorCode(err);
  errorLogger.log({
    module: "error",
    action: "REQUEST_ERROR",
    errorCode,
    err,
    method: req.method,
    url: req.originalUrl
  });
  next(err);
};
