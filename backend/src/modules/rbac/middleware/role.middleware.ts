import { NextFunction, Request, Response } from "express";
import { AppError } from "../../../core/exceptions/app-error";
import { securityLogger } from "../../../core/logger";

export const requireRoles = (...roles: string[]) => (req: Request, _res: Response, next: NextFunction): void => {
  const roleName = req.auth?.roleName;
  if (!roleName || !roles.includes(roleName)) {
    securityLogger.permissionDenied({
      requiredRoles: roles,
      currentRole: roleName,
      path: req.originalUrl,
      method: req.method
    });
    throw new AppError("Forbidden", 403, "AUTH_FORBIDDEN");
  }

  next();
};
