import { NextFunction, Request, Response } from "express";
import { AppError } from "../../../core/exceptions/app-error";
import { verifyAccessToken } from "../utils/jwt";
import { securityLogger, updateRequestContext } from "../../../core/logger";
import { prisma } from "../../../core/prisma/client";
import { SubscriptionAccessService } from "../../../core/subscription/subscription-access.service";

const subscriptionAccess = new SubscriptionAccessService();

function mayBypassSubscriptionGuard(req: Request) {
  if (req.method === "OPTIONS") return true;
  return req.originalUrl.startsWith("/api/v1/auth/logout")
    || req.originalUrl.startsWith("/api/v1/auth/sessions")
    || req.originalUrl.startsWith("/api/v1/subscription");
}

export const jwtAuthMiddleware = async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith("Bearer ")) {
    securityLogger.invalidJwt({ path: req.originalUrl, method: req.method, reason: "MISSING_BEARER_TOKEN" });
    return next(new AppError("Unauthorized", 401, "AUTH_UNAUTHORIZED"));
  }

  const token = authHeader.replace("Bearer ", "").trim();
  let payload;
  try {
    payload = verifyAccessToken(token);
  } catch (_error) {
    securityLogger.invalidJwt({ path: req.originalUrl, method: req.method, reason: "TOKEN_VERIFICATION_FAILED" });
    return next(new AppError("Unauthorized", 401, "AUTH_UNAUTHORIZED"));
  }

  try {
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (!payload.sessionId || !uuidRegex.test(payload.sessionId)) {
      securityLogger.invalidJwt({ path: req.originalUrl, method: req.method, reason: "INVALID_SESSION_UUID" });
      return next(new AppError("Unauthorized", 401, "AUTH_UNAUTHORIZED"));
    }

    const dbSession = await prisma.session.findFirst({
      where: {
        id: payload.sessionId,
        status: "ACTIVE",
        expiresAt: { gt: new Date() },
        tenant: { status: "ACTIVE", deletedAt: null },
        user: { status: "ACTIVE", deletedAt: null }
      },
      include: { user: { include: { role: true } } }
    });

    if (!dbSession) {
      securityLogger.invalidJwt({ path: req.originalUrl, method: req.method, reason: "SESSION_USER_OR_TENANT_INACTIVE" });
      return next(new AppError("Unauthorized", 401, "AUTH_UNAUTHORIZED"));
    }

    if (dbSession.user.role.name !== payload.roleName) {
      securityLogger.invalidJwt({ path: req.originalUrl, method: req.method, reason: "ROLE_MISMATCH_WITH_DB" });
      return next(new AppError("Unauthorized", 401, "AUTH_UNAUTHORIZED"));
    }

    if (payload.activePlantId) {
      const hasPlantAccess = await prisma.userPlant.findFirst({
        where: { userId: dbSession.userId, plantId: payload.activePlantId, isActive: true }
      });
      if (!hasPlantAccess) {
        securityLogger.invalidJwt({ path: req.originalUrl, method: req.method, reason: "PLANT_ACCESS_REVOKED" });
        return next(new AppError("Unauthorized", 401, "AUTH_UNAUTHORIZED"));
      }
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

    // Billing/subscription recovery remains reachable after trial/subscription expiry.
    // All normal tenant operations, including reads, fail closed once access is no longer operational.
    if (!mayBypassSubscriptionGuard(req)) {
      await subscriptionAccess.assertTenantOperationalAccess(payload.tenantId);
    }

    next();
  } catch (error) {
    next(error);
  }
};
