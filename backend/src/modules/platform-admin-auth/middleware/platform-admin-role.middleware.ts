import type { NextFunction, Request, Response } from "express";
import type { PlatformAdminRole } from "@prisma/client";
import { AppError } from "../../../core/exceptions/app-error";

export const requirePlatformRoles = (...roles: PlatformAdminRole[]) => (req: Request, _res: Response, next: NextFunction) => {
  if (!req.platformAuth || !roles.includes(req.platformAuth.role)) {
    return next(new AppError("Forbidden", 403, "PLATFORM_ADMIN_FORBIDDEN"));
  }
  next();
};

export const requirePlatformPermission = (permission: string) => (req: Request, _res: Response, next: NextFunction) => {
  if (!req.platformAuth) return next(new AppError("Unauthorized", 401, "PLATFORM_AUTH_UNAUTHORIZED"));
  if (req.platformAuth.role === "SUPER_ADMIN" || req.platformAuth.permissions.includes(permission)) return next();
  return next(new AppError("Forbidden", 403, "PLATFORM_ADMIN_FORBIDDEN"));
};
