import { NextFunction, Request, Response } from "express";
import { ZodSchema } from "zod";
import { ValidationError } from "../exceptions/validation-error";

const mapIssueToUserMessage = (issue?: { message?: string; path?: Array<string | number> }) => {
  const message = issue?.message?.trim();
  if (!message) return "Please check the highlighted fields and try again.";
  if (message.toLowerCase() === "required") {
    const rawField = issue?.path?.join(".") ?? "field";
    const fieldName = rawField.split(".").pop()?.replace(/([A-Z])/g, " $1").toLowerCase() ?? "field";
    return `Please provide ${fieldName}.`;
  }
  return message;
};

export const validateRequest =
  (schema: ZodSchema) =>
  (req: Request, _res: Response, next: NextFunction): void => {
    let parsed = schema.safeParse({ body: req.body, params: req.params, query: req.query });
    if (!parsed.success) {
      const directBody = schema.safeParse(req.body);
      if (directBody.success) {
        req.body = directBody.data;
        return next();
      }
      const issue = parsed.error.issues[0];
      throw new ValidationError(issue?.message ?? "Validation failed", issue?.path?.join("."), mapIssueToUserMessage(issue));
    }

    if (parsed.data && typeof parsed.data === "object") {
      if ("body" in parsed.data && parsed.data.body !== undefined) req.body = parsed.data.body;
      if ("params" in parsed.data && parsed.data.params !== undefined) req.params = parsed.data.params as Record<string, string>;
      if ("query" in parsed.data && parsed.data.query !== undefined) req.query = parsed.data.query as Record<string, string>;
    }
    next();
  };
