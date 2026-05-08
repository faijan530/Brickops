import { NextFunction, Request, Response } from "express";

export const sanitizeRequest = (req: Request, _res: Response, next: NextFunction): void => {
  const sanitizeObject = (input: unknown): unknown => {
    if (typeof input === "string") {
      return input.replace(/[<>$]/g, "").trim();
    }

    if (Array.isArray(input)) {
      return input.map(sanitizeObject);
    }

    if (input && typeof input === "object") {
      return Object.entries(input as Record<string, unknown>).reduce<Record<string, unknown>>((acc, [key, value]) => {
        acc[key] = sanitizeObject(value);
        return acc;
      }, {});
    }

    return input;
  };

  req.body = sanitizeObject(req.body);
  next();
};