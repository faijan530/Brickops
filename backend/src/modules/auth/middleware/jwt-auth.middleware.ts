import { NextFunction, Request, Response } from "express";
import { AppError } from "../../../core/exceptions/app-error";
import { verifyAccessToken } from "../utils/jwt";

export const jwtAuthMiddleware = (req: Request, _res: Response, next: NextFunction): void => {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith("Bearer ")) {
    throw new AppError("Unauthorized", 401, "AUTH_UNAUTHORIZED");
  }

  const token = authHeader.replace("Bearer ", "").trim();
  const payload = verifyAccessToken(token);

  req.auth = {
    userId: payload.sub,
    tenantId: payload.tenantId,
    roleId: payload.roleId,
    roleName: payload.roleName,
    activePlantId: payload.activePlantId,
    sessionId: payload.sessionId
  };

  next();
};