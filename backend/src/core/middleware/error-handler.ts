import { NextFunction, Request, Response } from "express";
import { AppError } from "../exceptions/app-error";
import { errorResponse } from "../../shared/utils/api-response";
import { Prisma } from "@prisma/client";
import { ValidationError } from "../exceptions/validation-error";
import { ConflictError } from "../exceptions/conflict-error";
import { DatabaseError } from "../exceptions/database-error";

function quotaError(err: Error) {
  const marker = "PLAN_QUOTA_EXCEEDED|";
  const index = err.message.indexOf(marker);
  if (index < 0) return null;
  const raw = err.message.slice(index + marker.length);
  const end = raw.lastIndexOf("\n");
  const candidate = (end >= 0 ? raw.slice(0, end) : raw).trim().replace(/^['"]|['"]$/g, "");
  try {
    const details = JSON.parse(candidate);
    return new AppError("Plan quota exceeded", 403, "PLAN_QUOTA_EXCEEDED", {
      userMessage: "You have reached this plan allowance for the current period. Upgrade your plan or wait for the allowance to reset.",
      ...details
    });
  } catch {
    return new AppError("Plan quota exceeded", 403, "PLAN_QUOTA_EXCEEDED", {
      userMessage: "You have reached this plan allowance for the current period."
    });
  }
}

export const errorHandler = (err: Error, req: Request, res: Response, _next: NextFunction): void => {
  const isProd = process.env.NODE_ENV === "production";

  if (err instanceof SyntaxError && "body" in err) {
    const parsedError = new ValidationError("Malformed JSON body", "body", "The request body is invalid JSON.");
    res.locals.errorCode = parsedError.code;
    errorResponse(res, parsedError);
    return;
  }

  if (err instanceof AppError) {
    res.locals.errorCode = err.code;
    errorResponse(res, err);
    return;
  }

  const planQuotaError = quotaError(err);
  if (planQuotaError) {
    res.locals.errorCode = planQuotaError.code;
    errorResponse(res, planQuotaError);
    return;
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === "P2002") {
      const fields = Array.isArray(err.meta?.target) ? err.meta?.target.join(", ") : "record";
      const conflict = new ConflictError("Unique constraint violation", "DB_DUPLICATE", "A record with the same values already exists.", fields);
      res.locals.errorCode = conflict.code;
      errorResponse(res, conflict);
      return;
    }
    if (err.code === "P2003") {
      const fkError = new ConflictError("Selected record or category was not found.", "DB_FK_CONSTRAINT", "The selected category, plant, or referenced record was not found. Please refresh and try again.");
      res.locals.errorCode = fkError.code;
      errorResponse(res, fkError);
      return;
    }
    const dbError = new DatabaseError(err.message, "DB_QUERY_FAILED");
    res.locals.errorCode = dbError.code;
    errorResponse(res, dbError);
    return;
  }

  if (err instanceof Prisma.PrismaClientInitializationError || err instanceof Prisma.PrismaClientRustPanicError) {
    const dbError = new DatabaseError("Database connection failed", "DB_UNAVAILABLE");
    res.locals.errorCode = dbError.code;
    errorResponse(res, dbError);
    return;
  }

  if (err instanceof Prisma.PrismaClientValidationError) {
    const validationError = new ValidationError("Invalid database input", undefined, "Invalid request data.");
    res.locals.errorCode = validationError.code;
    errorResponse(res, validationError);
    return;
  }

  const internalError = new AppError(
    isProd ? "Internal server error" : err.message,
    500,
    "INTERNAL_ERROR",
    { userMessage: "Something went wrong. Please try again." }
  );
  res.locals.errorCode = internalError.code;
  errorResponse(res, internalError);
};
