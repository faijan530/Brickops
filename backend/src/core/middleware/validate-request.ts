import { NextFunction, Request, Response } from "express";
import { ZodSchema } from "zod";
import { AppError } from "../exceptions/app-error";

export const validateRequest =
  (schema: ZodSchema) =>
  (req: Request, _res: Response, next: NextFunction): void => {
    const parsed = schema.safeParse({ body: req.body, params: req.params, query: req.query });
    if (!parsed.success) {
      throw new AppError(parsed.error.issues[0]?.message ?? "Validation failed", 422, "VALIDATION_ERROR");
    }

    req.body = parsed.data.body;
    req.params = parsed.data.params as Record<string, string>;
    req.query = parsed.data.query as Record<string, string>;
    next();
  };