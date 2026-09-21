import { randomUUID } from "crypto";
import { add } from "date-fns";
import { AppError } from "../../../core/exceptions/app-error";
import { AuditRepository } from "../../audit/repository/audit.repository";
import { AuthRepository } from "../repository/auth.repository";
import { signAccessToken, signRefreshToken, verifyRefreshToken } from "../utils/jwt";
import { comparePassword } from "../utils/password";
import { TenantRepository } from "../../tenant/repository/tenant.repository";
import { applicationLogger, securityLogger } from "../../../core/logger";
import { resolveSelectableOperationalPlant } from "../../../shared/security/plant-scope";
import { sessionService } from "./session.service";

export class AuthService {
  private readonly authRepository = new AuthRepository();
  private readonly auditRepository = new AuditRepository();
  private readonly tenantRepository = new TenantRepository();

  async register(payload: {
    businessName: string;
    ownerName: string;
    mobile: string;
    password: string;
    email?: string;
    gstin?: string | null;
    businessType?: string;
    planCode: string;
    billingCycle: "MONTHLY" | "YEARLY";
    ipAddress?: string;
    userAgent?: string;
  }) {
    const created = await this.tenantRepository.createBusinessAccount(payload);

    const refreshTokenId = randomUUID();
    const session = await this.authRepository.createSession({
      tenantId: created.tenant.id,
      userId: created.owner.id,
      refreshTokenId,
      expiresAt: add(new Date(), { days: 7 }),
      ipAddress: payload.ipAddress,
      userAgent: payload.userAgent
    });

    const accessToken = signAccessToken({
      sub: created.owner.id,
      tenantId: created.tenant.id,
      roleId: created.owner.roleId,
      roleName: created.owner.role.name,
      sessionId: session.id
    });

    const refreshToken = signRefreshToken({
      sub: created.owner.id,
      tenantId: created.tenant.id,
      tokenId: refreshTokenId,
      sessionId: session.id
    });

    await this.auditRepository.createLog({
      tenantId: created.tenant.id,
      userId: created.owner.id,
      action: "REGISTRATION",
      entityType: "tenant",
      entityId: created.tenant.id,
      ipAddress: payload.ipAddress,
      newValue: {
        businessName: created.tenant.businessName,
        planCode: created.plan.code,
        billingCycle: payload.billingCycle,
        subscriptionStatus: created.subscription.status,
        trialEndsAt: created.subscription.trialEndsAt
      }
    });
    applicationLogger.businessEvent({
      module: "auth",
      action: "TENANT_CREATED",
      entityType: "tenant",
      entityId: created.tenant.id
    });

    return {
      accessToken,
      refreshToken,
      sessionId: session.id,
      user: {
        id: created.owner.id,
        tenantId: created.tenant.id,
        fullName: created.owner.fullName,
        email: created.owner.email,
        mobile: created.owner.mobile,
        role: created.owner.role
      },
      tenant: {
        id: created.tenant.id,
        name: created.tenant.businessName
      },
      subscription: {
        planCode: created.plan.code,
        planName: created.plan.name,
        status: created.subscription.status,
        trialDays: created.plan.trialDays,
        trialStartedAt: created.subscription.trialStartedAt,
        trialEndsAt: created.subscription.trialEndsAt,
        billingCycle: payload.billingCycle,
        priceVersionId: created.selectedPrice.id,
        requiresPaymentBeforeUse: created.subscription.status === "EXPIRED"
      },
      onboarding: created.onboardingStatus,
      activePlantId: null,
      plantReselectionRequired: false
    };
  }

  async login(payload: { identifier: string; password: string; activePlantId?: string; ipAddress?: string; userAgent?: string }) {
    const user = await this.authRepository.findUserByEmailOrMobile(payload.identifier.toLowerCase());
    if (!user) {
      securityLogger.failedLogin(payload.identifier, { reason: "USER_NOT_FOUND", ipAddress: payload.ipAddress });
      throw new AppError("Invalid credentials", 401, "AUTH_INVALID");
    }

    if (user.status !== "ACTIVE") {
      securityLogger.failedLogin(payload.identifier, { reason: "USER_INACTIVE", ipAddress: payload.ipAddress });
      throw new AppError("Invalid credentials", 401, "AUTH_INVALID");
    }

    const isPasswordCorrect = await comparePassword(payload.password, user.passwordHash);
    if (!isPasswordCorrect) {
      securityLogger.failedLogin(payload.identifier, { reason: "INVALID_PASSWORD", ipAddress: payload.ipAddress });
      throw new AppError("Invalid credentials", 401, "AUTH_INVALID");
    }

    if (user.tenant.status !== "ACTIVE" || user.tenant.deletedAt) {
      securityLogger.failedLogin(payload.identifier, { reason: "TENANT_INACTIVE", ipAddress: payload.ipAddress });
      throw new AppError("Business account access is disabled. Contact support.", 403, "TENANT_ACCESS_DISABLED");
    }

    if (payload.activePlantId) {
      await resolveSelectableOperationalPlant(
        user.tenantId,
        user.id,
        payload.activePlantId
      );
    }

    const refreshTokenId = randomUUID();
    const session = await this.authRepository.createSession({
      tenantId: user.tenantId,
      userId: user.id,
      refreshTokenId,
      activePlantId: payload.activePlantId,
      expiresAt: add(new Date(), { days: 7 }),
      ipAddress: payload.ipAddress,
      userAgent: payload.userAgent
    });

    const accessToken = signAccessToken({
      sub: user.id,
      tenantId: user.tenantId,
      roleId: user.roleId,
      roleName: user.role.name,
      activePlantId: payload.activePlantId,
      sessionId: session.id
    });

    const refreshToken = signRefreshToken({
      sub: user.id,
      tenantId: user.tenantId,
      tokenId: refreshTokenId,
      sessionId: session.id
    });

    await this.auditRepository.createLog({
      tenantId: user.tenantId,
      userId: user.id,
      action: "LOGIN",
      entityType: "session",
      entityId: session.id,
      ipAddress: payload.ipAddress
    });
    applicationLogger.businessEvent({
      module: "auth",
      action: "USER_LOGGED_IN",
      entityType: "session",
      entityId: session.id
    });

    return {
      accessToken,
      refreshToken,
      sessionId: session.id,
      user: {
        id: user.id,
        tenantId: user.tenantId,
        fullName: user.fullName,
        email: user.email,
        mobile: user.mobile,
        role: user.role
      },
      onboarding: user.tenant.onboardingStatus,
      activePlantId: session.activePlantId ?? null,
      plantReselectionRequired: false
    };
  }

  async logout(input: { sessionId: string; tenantId: string; userId: string; ipAddress?: string }) {
    await this.authRepository.revokeSessionById(input.sessionId, input.tenantId, input.userId);
    await this.auditRepository.createLog({
      tenantId: input.tenantId,
      userId: input.userId,
      action: "LOGOUT",
      entityType: "session",
      entityId: input.sessionId,
      ipAddress: input.ipAddress
    });
  }

  async refresh(refreshToken: string, ipAddress?: string) {
    const payload = verifyRefreshToken(refreshToken);
    const session = await this.authRepository.findActiveSessionByRefreshTokenId(payload.tokenId);

    if (!session || session.userId !== payload.sub || session.id !== payload.sessionId) {
      throw new AppError("Invalid refresh token", 401, "AUTH_REFRESH_INVALID");
    }

    const plantContext = await sessionService.reconcileActivePlant({
      sessionId: session.id,
      tenantId: session.tenantId,
      userId: session.userId,
      activePlantId: session.activePlantId,
      plantReselectionRequired: session.plantReselectionRequired
    });

    const accessToken = signAccessToken({
      sub: session.user.id,
      tenantId: session.tenantId,
      roleId: session.user.roleId,
      roleName: session.user.role.name,
      activePlantId: plantContext.activePlantId ?? undefined,
      sessionId: session.id
    });

    await this.auditRepository.createLog({
      tenantId: session.tenantId,
      userId: session.user.id,
      action: "REFRESH_TOKEN",
      entityType: "session",
      entityId: session.id,
      ipAddress,
      newValue: {
        activePlantId: plantContext.activePlantId,
        plantReselectionRequired: plantContext.plantReselectionRequired
      }
    });

    return {
      accessToken,
      onboarding: session.user.tenant.onboardingStatus,
      activePlantId: plantContext.activePlantId,
      plantReselectionRequired: plantContext.plantReselectionRequired
    };
  }
}
