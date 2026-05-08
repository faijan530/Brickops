import { NextFunction, Request, Response } from "express";
import { AppError } from "../exceptions/app-error";
import { errorResponse } from "../../shared/utils/api-response";
import { Prisma } from "@prisma/client";

export const errorHandler = (err: Error, req: Request, res: Response, _next: NextFunction): void => {
  if (err instanceof SyntaxError && "body" in err) {
    res.locals.errorCode = "VALIDATION_ERROR";
    errorResponse(res, "Malformed JSON body", "BAD_JSON", 400);
    return;
  }

  if (err instanceof AppError) {
    res.locals.errorCode = err.errorCode;
    errorResponse(res, err.message, err.errorCode, err.statusCode);
    return;
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === "P2002") {
      res.locals.errorCode = "DB_DUPLICATE";
      errorResponse(res, "Unique constraint violation", "DB_DUPLICATE", 409);
      return;
    }
    if (err.code === "P2003") {
      res.locals.errorCode = "DB_FK_CONSTRAINT";
      errorResponse(res, "Related record not found", "DB_FK_CONSTRAINT", 409);
      return;
    }
  }

  res.locals.errorCode = "INTERNAL_ERROR";
  errorResponse(res, "Internal server error", "INTERNAL_ERROR", 500);
};
