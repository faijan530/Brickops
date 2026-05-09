import { NextFunction, Request, Response } from "express";
import { ZodSchema } from "zod";
import { ValidationError } from "../exceptions/validation-error";

export const validateRequest =
  (schema: ZodSchema) =>
  (req: Request, _res: Response, next: NextFunction): void => {
    const parsed = schema.safeParse({ body: req.body, params: req.params, query: req.query });
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      throw new ValidationError(issue?.message ?? "Validation failed", issue?.path?.join("."));
    }

    req.body = parsed.data.body;
    req.params = parsed.data.params as Record<string, string>;
    req.query = parsed.data.query as Record<string, string>;
    next();
  };
