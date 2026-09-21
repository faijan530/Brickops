import { NextFunction, Request, Response } from "express";
import { AppError } from "../../../core/exceptions/app-error";
import { verifyAccessToken } from "../utils/jwt";
import { securityLogger, updateRequestContext } from "../../../core/logger";
import { prisma } from "../../../core/prisma/client";
import { SubscriptionAccessService } from "../../../core/subscription/subscription-access.service";
import { sessionService } from "../service/session.service";

const subscriptionAccess = new SubscriptionAccessService();

function mayBypassSubscriptionGuard(req: Request) {
  if (req.method === "OPTIONS") return true;
  return req.originalUrl.startsWith("/api/v1/auth/logout")
    || req.originalUrl.startsWith("/api/v1/auth/sessions")
    || req.originalUrl.startsWith("/api/v1/auth/session/active-plant")
    || req.originalUrl.startsWith("/api/v1/subscription");
}

function mayBypassPlantReselectionGuard(req: Request) {
  if (req.method === "OPTIONS") return true;
  if (req.originalUrl.startsWith("/api/v1/auth/logout")) return true;
  if (req.originalUrl.startsWith("/api/v1/auth/sessions")) return true;
  if (req.originalUrl.startsWith("/api/v1/auth/session/active-plant")) return true;
  if (req.originalUrl.startsWith("/api/v1/subscription")) return true;
  return req.method === "GET" && req.originalUrl.startsWith("/api/v1/plants");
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

    if (
      dbSession.userId !== payload.sub
      || dbSession.tenantId !== payload.tenantId
      || dbSession.user.roleId !== payload.roleId
      || dbSession.user.role.name !== payload.roleName
    ) {
      securityLogger.invalidJwt({ path: req.originalUrl, method: req.method, reason: "SESSION_IDENTITY_MISMATCH" });
      return next(new AppError("Unauthorized", 401, "AUTH_UNAUTHORIZED"));
    }

    const plantContext = await sessionService.reconcileActivePlant({
      sessionId: dbSession.id,
      tenantId: dbSession.tenantId,
      userId: dbSession.userId,
      activePlantId: dbSession.activePlantId,
      plantReselectionRequired: dbSession.plantReselectionRequired
    });

    if (plantContext.plantReselectionRequired && !mayBypassPlantReselectionGuard(req)) {
      securityLogger.invalidJwt({
        path: req.originalUrl,
        method: req.method,
        reason: "ACTIVE_PLANT_RESELECTION_REQUIRED"
      });
      return next(new AppError(
        "Select an active plant to continue",
        409,
        "ACTIVE_PLANT_RESELECTION_REQUIRED",
        { userMessage: "Your previous plant is no longer available. Select an active plant to continue." }
      ));
    }

    req.auth = {
      userId: dbSession.userId,
      tenantId: dbSession.tenantId,
      roleId: dbSession.user.roleId,
      roleName: dbSession.user.role.name,
      activePlantId: plantContext.activePlantId ?? undefined,
      sessionId: dbSession.id
    };
    updateRequestContext({ userId: dbSession.userId, tenantId: dbSession.tenantId });

    // Billing/subscription recovery remains reachable after trial/subscription expiry.
    // All normal tenant operations, including reads, fail closed once access is no longer operational.
    if (!mayBypassSubscriptionGuard(req)) {
      await subscriptionAccess.assertTenantOperationalAccess(dbSession.tenantId);
    }

    next();
  } catch (error) {
    next(error);
  }
};
