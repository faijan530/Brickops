import { randomUUID } from "crypto";
import { add } from "date-fns";
import { AppError } from "../../../core/exceptions/app-error";
import { logger } from "../../../core/logger/pino";
import { AuditRepository } from "../../audit/repository/audit.repository";
import { comparePassword, hashPassword } from "../utils/password";
import { signAccessToken, signRefreshToken, verifyRefreshToken } from "../utils/jwt";
import { AuthRepository } from "../repository/auth.repository";
import { TenantRepository } from "../../tenant/repository/tenant.repository";

export class AuthService {
  private readonly authRepository = new AuthRepository();
  private readonly auditRepository = new AuditRepository();
  private readonly tenantRepository = new TenantRepository();

  async register(payload: {
    tenant: { name: string; businessType: string; gstin?: string; mobile: string; email: string };
    owner: { fullName: string; mobile: string; email: string; password: string };
    plant: { name: string; address: string; state: string; district: string };
    ipAddress?: string;
  }) {
    const passwordHash = await hashPassword(payload.owner.password);
    const result = await this.tenantRepository.createTenantWithOwnerAndPlant({
      tenant: { ...payload.tenant, email: payload.tenant.email.toLowerCase() },
      owner: { ...payload.owner, email: payload.owner.email.toLowerCase(), passwordHash },
      plant: payload.plant
    });

    await this.auditRepository.createLog({
      action: "REGISTRATION",
      entityType: "tenant",
      entityId: result.tenant.id,
      tenantId: result.tenant.id,
      userId: result.user.id,
      ipAddress: payload.ipAddress,
      newValue: { tenantName: result.tenant.name, owner: result.user.email, plant: result.plant.name }
    });

    logger.info({ tenantId: result.tenant.id, userId: result.user.id }, "Tenant registration completed");
    return result;
  }

  async login(payload: { identifier: string; password: string; activePlantId?: string; ipAddress?: string; userAgent?: string }) {
    const user = await this.authRepository.findUserByEmailOrMobile(payload.identifier.toLowerCase());
    if (!user) throw new AppError("Invalid credentials", 401, "AUTH_INVALID");

    const isPasswordCorrect = await comparePassword(payload.password, user.passwordHash);
    if (!isPasswordCorrect) throw new AppError("Invalid credentials", 401, "AUTH_INVALID");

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

    return { accessToken, refreshToken, user, session };
  }

  async logout(input: { sessionId: string; tenantId: string; userId: string; ipAddress?: string }) {
    await this.authRepository.revokeSessionById(input.sessionId);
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

    const accessToken = signAccessToken({
      sub: session.user.id,
      tenantId: session.tenantId,
      roleId: session.user.roleId,
      roleName: session.user.role.name,
      activePlantId: session.activePlantId ?? undefined,
      sessionId: session.id
    });

    await this.auditRepository.createLog({
      tenantId: session.tenantId,
      userId: session.user.id,
      action: "REFRESH_TOKEN",
      entityType: "session",
      entityId: session.id,
      ipAddress
    });

    return { accessToken };
  }
}