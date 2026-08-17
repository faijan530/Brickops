import { randomUUID } from "node:crypto";
import { config } from "../../../core/config";
import { AppError } from "../../../core/exceptions/app-error";
import { securityLogger } from "../../../core/logger";
import { comparePassword } from "../../auth/utils/password";
import { PlatformAdminAuditRepository } from "../../platform-admin/repository/platform-admin-audit.repository";
import { PlatformAdminAuthRepository } from "../repository/platform-admin-auth.repository";
import { decryptMfaSecret, verifyTotp } from "../utils/platform-admin-mfa";
import {
  signPlatformAccessToken,
  signPlatformMfaChallenge,
  signPlatformRefreshToken,
  verifyPlatformMfaChallenge,
  verifyPlatformRefreshToken
} from "../utils/platform-admin-jwt";

function durationMs(value: string, fallbackMs: number) {
  const match = /^(\d+)(s|m|h|d)$/.exec(value.trim());
  if (!match) return fallbackMs;
  const amount = Number(match[1]);
  const factor = match[2] === "s" ? 1000 : match[2] === "m" ? 60_000 : match[2] === "h" ? 3_600_000 : 86_400_000;
  return amount * factor;
}

function permissions(value: unknown) {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
}

export class PlatformAdminAuthService {
  private readonly repository = new PlatformAdminAuthRepository();
  private readonly audit = new PlatformAdminAuditRepository();

  private async issueSession(admin: Awaited<ReturnType<PlatformAdminAuthRepository["findById"]>> & {}, meta: { ipAddress?: string; userAgent?: string }) {
    if (!admin || admin.status !== "ACTIVE") throw new AppError("Invalid credentials", 401, "PLATFORM_AUTH_INVALID");
    const refreshTokenId = randomUUID();
    const session = await this.repository.createSession({
      platformAdminId: admin.id,
      refreshTokenId,
      expiresAt: new Date(Date.now() + durationMs(config.PLATFORM_ADMIN_JWT_REFRESH_EXPIRES_IN, 12 * 60 * 60 * 1000)),
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent
    });
    const claims = { sub: admin.id, role: admin.role, permissions: permissions(admin.permissions), sessionId: session.id };
    const accessToken = signPlatformAccessToken({ ...claims, tokenType: "platform_access" });
    const refreshToken = signPlatformRefreshToken({ sub: admin.id, tokenId: refreshTokenId, sessionId: session.id, tokenType: "platform_refresh" });
    await Promise.all([
      this.repository.markLogin(admin.id),
      this.audit.create({
        platformAdminId: admin.id,
        action: "PLATFORM_ADMIN_LOGIN",
        entityType: "platform_admin_session",
        entityId: session.id,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent
      })
    ]);
    return {
      accessToken,
      refreshToken,
      sessionId: session.id,
      admin: { id: admin.id, fullName: admin.fullName, email: admin.email, role: admin.role, permissions: permissions(admin.permissions) }
    };
  }

  async login(input: { email: string; password: string; ipAddress?: string; userAgent?: string }) {
    const email = input.email.toLowerCase();
    const admin = await this.repository.findByEmail(email);
    if (!admin || admin.status !== "ACTIVE") {
      securityLogger.failedLogin(email, { reason: admin ? "PLATFORM_ADMIN_INACTIVE" : "PLATFORM_ADMIN_NOT_FOUND", ipAddress: input.ipAddress });
      throw new AppError("Invalid credentials", 401, "PLATFORM_AUTH_INVALID");
    }
    if (!(await comparePassword(input.password, admin.passwordHash))) {
      securityLogger.failedLogin(email, { reason: "PLATFORM_ADMIN_INVALID_PASSWORD", ipAddress: input.ipAddress });
      await this.audit.create({
        platformAdminId: admin.id,
        action: "PLATFORM_ADMIN_LOGIN_FAILED",
        entityType: "platform_admin",
        entityId: admin.id,
        reason: "INVALID_PASSWORD",
        ipAddress: input.ipAddress,
        userAgent: input.userAgent
      });
      throw new AppError("Invalid credentials", 401, "PLATFORM_AUTH_INVALID");
    }

    const mfaRequired = admin.mfaEnabled || config.PLATFORM_ADMIN_REQUIRE_MFA || config.NODE_ENV === "production";
    if (mfaRequired) {
      if (!admin.mfaEnabled || !admin.mfaSecretEncrypted) {
        throw new AppError("MFA setup is required for this platform admin", 403, "PLATFORM_ADMIN_MFA_SETUP_REQUIRED");
      }
      return { mfaRequired: true, challengeToken: signPlatformMfaChallenge({ sub: admin.id, tokenType: "platform_mfa_challenge" }) };
    }
    return { mfaRequired: false, ...(await this.issueSession(admin, input)) };
  }

  async verifyMfa(input: { challengeToken: string; code: string; ipAddress?: string; userAgent?: string }) {
    let challenge;
    try {
      challenge = verifyPlatformMfaChallenge(input.challengeToken);
    } catch (_error) {
      throw new AppError("Invalid or expired MFA challenge", 401, "PLATFORM_MFA_CHALLENGE_INVALID");
    }
    if (challenge.tokenType !== "platform_mfa_challenge") throw new AppError("Invalid MFA challenge", 401, "PLATFORM_MFA_CHALLENGE_INVALID");
    const admin = await this.repository.findById(challenge.sub);
    if (!admin || admin.status !== "ACTIVE" || !admin.mfaEnabled || !admin.mfaSecretEncrypted) {
      throw new AppError("Invalid MFA challenge", 401, "PLATFORM_MFA_CHALLENGE_INVALID");
    }
    const valid = verifyTotp(decryptMfaSecret(admin.mfaSecretEncrypted), input.code);
    if (!valid) {
      await this.audit.create({
        platformAdminId: admin.id,
        action: "PLATFORM_ADMIN_MFA_FAILED",
        entityType: "platform_admin",
        entityId: admin.id,
        reason: "INVALID_TOTP",
        ipAddress: input.ipAddress,
        userAgent: input.userAgent
      });
      throw new AppError("Invalid MFA code", 401, "PLATFORM_MFA_INVALID");
    }
    return this.issueSession(admin, input);
  }

  async refresh(refreshToken: string) {
    let payload;
    try {
      payload = verifyPlatformRefreshToken(refreshToken);
    } catch (_error) {
      throw new AppError("Invalid refresh token", 401, "PLATFORM_REFRESH_INVALID");
    }
    const session = await this.repository.findActiveSessionByRefreshTokenId(payload.tokenId);
    if (!session || session.id !== payload.sessionId || session.platformAdminId !== payload.sub || payload.tokenType !== "platform_refresh") {
      throw new AppError("Invalid refresh token", 401, "PLATFORM_REFRESH_INVALID");
    }
    const admin = session.platformAdmin;
    const accessToken = signPlatformAccessToken({
      sub: admin.id,
      role: admin.role,
      permissions: permissions(admin.permissions),
      sessionId: session.id,
      tokenType: "platform_access"
    });
    return { accessToken };
  }

  async logout(input: { platformAdminId: string; sessionId: string; ipAddress?: string; userAgent?: string }) {
    await this.repository.revokeSession(input.sessionId);
    await this.audit.create({
      platformAdminId: input.platformAdminId,
      action: "PLATFORM_ADMIN_LOGOUT",
      entityType: "platform_admin_session",
      entityId: input.sessionId,
      ipAddress: input.ipAddress,
      userAgent: input.userAgent
    });
  }
}
