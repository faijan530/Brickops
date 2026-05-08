import { NextFunction, Request, Response } from "express";
import { AppError } from "../../../core/exceptions/app-error";

export const requireRoles = (...roles: string[]) => (req: Request, _res: Response, next: NextFunction): void => {
  const roleName = req.auth?.roleName;
  if (!roleName || !roles.includes(roleName)) {
    throw new AppError("Forbidden", 403, "AUTH_FORBIDDEN");
  }

  next();
};