import type { NextFunction, Request, Response } from "express";
import { AppError } from "../../../core/exceptions/app-error";
import { updateRequestContext, securityLogger } from "../../../core/logger";
import { PlatformAdminAuthRepository } from "../repository/platform-admin-auth.repository";
import { verifyPlatformAccessToken } from "../utils/platform-admin-jwt";

const repository = new PlatformAdminAuthRepository();

export const platformAdminAuthMiddleware = async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) return next(new AppError("Unauthorized", 401, "PLATFORM_AUTH_UNAUTHORIZED"));

  try {
    const payload = verifyPlatformAccessToken(header.slice(7).trim());
    if (payload.tokenType !== "platform_access") throw new Error("wrong token type");
    const session = await repository.findActiveSessionById(payload.sessionId);
    if (!session || session.platformAdminId !== payload.sub || session.platformAdmin.role !== payload.role) {
      throw new Error("inactive or mismatched session");
    }
    const permissions = Array.isArray(session.platformAdmin.permissions)
      ? session.platformAdmin.permissions.filter((value): value is string => typeof value === "string")
      : [];
    req.platformAuth = { platformAdminId: session.platformAdmin.id, role: session.platformAdmin.role, permissions, sessionId: session.id };
    updateRequestContext({ userId: session.platformAdmin.id });
    next();
  } catch (_error) {
    securityLogger.invalidJwt({ path: req.originalUrl, method: req.method, reason: "PLATFORM_TOKEN_VERIFICATION_FAILED" });
    next(new AppError("Unauthorized", 401, "PLATFORM_AUTH_UNAUTHORIZED"));
  }
};
