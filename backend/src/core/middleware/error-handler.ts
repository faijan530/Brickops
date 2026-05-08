import { NextFunction, Request, Response } from "express";
import { AppError } from "../exceptions/app-error";
import { errorResponse } from "../../shared/utils/api-response";
import { logger } from "../logger/pino";

export const errorHandler = (err: Error, req: Request, res: Response, _next: NextFunction): void => {
  if (err instanceof SyntaxError && "body" in err) {
    errorResponse(res, "Malformed JSON body", "BAD_JSON", 400);
    return;
  }

  if (err instanceof AppError) {
    errorResponse(res, err.message, err.errorCode, err.statusCode);
    return;
  }

  logger.error({ err, path: req.path, method: req.method }, "Unhandled error");
  errorResponse(res, "Internal server error", "INTERNAL_ERROR", 500);
};
