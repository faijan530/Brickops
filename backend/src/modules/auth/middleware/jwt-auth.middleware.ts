import { NextFunction, Request, Response } from "express";
import { AppError } from "../../../core/exceptions/app-error";
import { verifyAccessToken } from "../utils/jwt";
import { securityLogger, updateRequestContext } from "../../../core/logger";

export const jwtAuthMiddleware = (req: Request, _res: Response, next: NextFunction): void => {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith("Bearer ")) {
    securityLogger.invalidJwt({ path: req.originalUrl, method: req.method, reason: "MISSING_BEARER_TOKEN" });
    throw new AppError("Unauthorized", 401, "AUTH_UNAUTHORIZED");
  }

  const token = authHeader.replace("Bearer ", "").trim();
  let payload;
  try {
    payload = verifyAccessToken(token);
  } catch (_error) {
    securityLogger.invalidJwt({ path: req.originalUrl, method: req.method, reason: "TOKEN_VERIFICATION_FAILED" });
    throw new AppError("Unauthorized", 401, "AUTH_UNAUTHORIZED");
  }

  req.auth = {
    userId: payload.sub,
    tenantId: payload.tenantId,
    roleId: payload.roleId,
    roleName: payload.roleName,
    activePlantId: payload.activePlantId,
    sessionId: payload.sessionId
  };
  updateRequestContext({ userId: payload.sub, tenantId: payload.tenantId });

  next();
};
