import { Prisma } from "@prisma/client";
import { createHmac, randomInt, randomUUID, timingSafeEqual } from "node:crypto";
import { config } from "../../../core/config";
import { AppError } from "../../../core/exceptions/app-error";
import { prisma } from "../../../core/prisma/client";
import { hashPassword } from "../utils/password";
import { revokeAllActiveUserSessions } from "./session.service";
import { PasswordRecoveryRepository, type PasswordRecoveryRequestStatus } from "../repository/password-recovery.repository";

const PUBLIC_REQUEST_MESSAGE =
  "If this mobile number is associated with a BrickOps account, your password reset request has been submitted. BrickOps support will contact you after verification.";
const PUBLIC_RESET_MESSAGE = "Password reset successfully. Please sign in with your new password.";
const RECOVERY_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const DEFAULT_EXPIRY_HOURS = 24;
const DEFAULT_MAX_ATTEMPTS = 5;

const recoveryError = (code: string, message: string, statusCode = 400) =>
  new AppError(message, statusCode, code, { userMessage: message });

const generateRecoveryCode = () => {
  const group = () => Array.from({ length: 4 }, () => RECOVERY_ALPHABET[randomInt(0, RECOVERY_ALPHABET.length)]).join("");
  return `${group()}-${group()}`;
};

const getRecoverySecret = () => {
  if (!config.PASSWORD_RECOVERY_HMAC_SECRET) {
    throw recoveryError("RECOVERY_UNAVAILABLE", "Password recovery is temporarily unavailable. Please contact BrickOps support.", 503);
  }
  return config.PASSWORD_RECOVERY_HMAC_SECRET;
};

const digestCode = (code: string, secret: string) =>
  createHmac("sha256", secret).update(code.trim().toUpperCase()).digest("hex");

const equalDigest = (left: string, right: string) => {
  const a = Buffer.from(left, "hex");
  const b = Buffer.from(right, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
};

type AdminMeta = {
  platformAdminId: string;
  correlationId?: string;
  ipAddress?: string;
  userAgent?: string;
};

type ManualShareChannel = "CALL" | "MANUAL_SMS" | "MANUAL_WHATSAPP" | "OTHER";
type LockedRecoveryRequest = {
  userId: string;
  tenantId: string | null;
  status: PasswordRecoveryRequestStatus;
};

export class PasswordRecoveryService {
  private readonly repository = new PasswordRecoveryRepository();

  async requestRecovery(input: { mobile: string }) {
    const mobile = input.mobile.trim();
    const user = await this.repository.findEligibleUserByMobile(mobile);
    if (!user) return { message: PUBLIC_REQUEST_MESSAGE };

    const { request, created } = await this.repository.findOrCreateOpenRequest(user.id, user.tenantId);
    if (!request) return { message: PUBLIC_REQUEST_MESSAGE };

    if (created) {
      await prisma.auditLog.create({
        data: {
          tenantId: user.tenantId,
          userId: user.id,
          action: "PASSWORD_RECOVERY_REQUESTED",
          entityType: "password_recovery_request",
          entityId: request.id
        }
      }).catch(() => undefined);
    }

    return { message: PUBLIC_REQUEST_MESSAGE };
  }

  async completeRecovery(input: { mobile: string; code: string; newPassword: string }) {
    const secret = getRecoverySecret();
    const mobile = input.mobile.trim();
    const suppliedDigest = digestCode(input.code, secret);
    const challenge = await this.repository.findLatestActiveChallengeForMobile(mobile);

    if (!challenge) {
      throw recoveryError("INVALID_OR_EXPIRED_RECOVERY_CODE", "The recovery code is invalid or expired.");
    }

    const now = new Date();
    if (challenge.lockedAt || challenge.attemptCount >= challenge.maxAttempts) {
      throw recoveryError("TOO_MANY_ATTEMPTS", "Too many recovery attempts. Please request a new recovery code.", 429);
    }

    if (challenge.expiresAt <= now) {
      await prisma.$transaction(async (tx) => {
        const requestRows = await tx.$queryRaw<Array<{ status: PasswordRecoveryRequestStatus }>>(Prisma.sql`
          SELECT "status" FROM "PasswordRecoveryRequest"
          WHERE "id" = ${challenge.recoveryRequestId}::uuid
          FOR UPDATE
        `);
        if (requestRows[0]?.status !== "CODE_ISSUED") return;

        const superseded = await tx.$executeRaw(Prisma.sql`
          UPDATE "PasswordRecoveryChallenge" SET "supersededAt" = NOW(), "updatedAt" = NOW()
          WHERE "id" = ${challenge.id}::uuid AND "supersededAt" IS NULL AND "consumedAt" IS NULL
        `);
        if (superseded === 1) {
          await tx.$executeRaw(Prisma.sql`
            UPDATE "PasswordRecoveryRequest" SET "status" = 'EXPIRED'::"PasswordRecoveryRequestStatus", "updatedAt" = NOW()
            WHERE "id" = ${challenge.recoveryRequestId}::uuid AND "status" = 'CODE_ISSUED'::"PasswordRecoveryRequestStatus"
          `);
        }
      });
      throw recoveryError("INVALID_OR_EXPIRED_RECOVERY_CODE", "The recovery code is invalid or expired.");
    }

    if (!equalDigest(suppliedDigest, challenge.codeDigest)) {
      const rows = await prisma.$queryRaw<{ attemptCount: number; maxAttempts: number }[]>(Prisma.sql`
        UPDATE "PasswordRecoveryChallenge"
        SET "attemptCount" = "attemptCount" + 1,
            "lockedAt" = CASE WHEN "attemptCount" + 1 >= "maxAttempts" THEN NOW() ELSE "lockedAt" END,
            "updatedAt" = NOW()
        WHERE "id" = ${challenge.id}::uuid
          AND "consumedAt" IS NULL
          AND "supersededAt" IS NULL
          AND "lockedAt" IS NULL
        RETURNING "attemptCount", "maxAttempts"
      `);
      const attempt = rows[0];
      await prisma.auditLog.create({
        data: {
          tenantId: challenge.tenantId,
          userId: challenge.userId,
          action: "PASSWORD_RESET_FAILED",
          entityType: "password_recovery_request",
          entityId: challenge.recoveryRequestId
        }
      }).catch(() => undefined);
      if (attempt && attempt.attemptCount >= attempt.maxAttempts) {
        throw recoveryError("TOO_MANY_ATTEMPTS", "Too many recovery attempts. Please request a new recovery code.", 429);
      }
      throw recoveryError("INVALID_OR_EXPIRED_RECOVERY_CODE", "The recovery code is invalid or expired.");
    }

    const newPasswordHash = await hashPassword(input.newPassword);
    const completed = await prisma.$transaction(async (tx) => {
      const requestRows = await tx.$queryRaw<Array<{ status: PasswordRecoveryRequestStatus }>>(Prisma.sql`
        SELECT "status" FROM "PasswordRecoveryRequest"
        WHERE "id" = ${challenge.recoveryRequestId}::uuid
        FOR UPDATE
      `);
      if (requestRows[0]?.status !== "CODE_ISSUED") return false;

      const consumed = await tx.$executeRaw(Prisma.sql`
        UPDATE "PasswordRecoveryChallenge"
        SET "consumedAt" = NOW(), "updatedAt" = NOW()
        WHERE "id" = ${challenge.id}::uuid
          AND "consumedAt" IS NULL
          AND "supersededAt" IS NULL
          AND "lockedAt" IS NULL
          AND "expiresAt" > NOW()
          AND "attemptCount" < "maxAttempts"
      `);
      if (consumed !== 1) return false;

      await tx.user.update({ where: { id: challenge.userId }, data: { passwordHash: newPasswordHash } });
      const requestUpdated = await tx.$executeRaw(Prisma.sql`
        UPDATE "PasswordRecoveryRequest"
        SET "status" = 'COMPLETED'::"PasswordRecoveryRequestStatus", "completedAt" = NOW(), "updatedAt" = NOW()
        WHERE "id" = ${challenge.recoveryRequestId}::uuid
          AND "status" = 'CODE_ISSUED'::"PasswordRecoveryRequestStatus"
      `);
      if (requestUpdated !== 1) {
        throw recoveryError("RECOVERY_STATE_CONFLICT", "Password recovery state changed unexpectedly. Please request a new recovery code.", 409);
      }

      await revokeAllActiveUserSessions({
        userId: challenge.userId,
        tenantId: challenge.tenantId
      }, tx);
      await tx.$executeRaw(Prisma.sql`
        UPDATE "PasswordRecoveryChallenge"
        SET "supersededAt" = NOW(), "updatedAt" = NOW()
        WHERE "userId" = ${challenge.userId}::uuid
          AND "id" <> ${challenge.id}::uuid
          AND "consumedAt" IS NULL
          AND "supersededAt" IS NULL
      `);
      await tx.$executeRaw(Prisma.sql`
        UPDATE "PasswordRecoveryRequest"
        SET "status" = 'CANCELLED'::"PasswordRecoveryRequestStatus", "cancelledAt" = NOW(), "updatedAt" = NOW()
        WHERE "userId" = ${challenge.userId}::uuid
          AND "id" <> ${challenge.recoveryRequestId}::uuid
          AND "status" IN ('PENDING'::"PasswordRecoveryRequestStatus", 'VERIFIED'::"PasswordRecoveryRequestStatus", 'CODE_ISSUED'::"PasswordRecoveryRequestStatus")
      `);
      await tx.auditLog.create({
        data: {
          tenantId: challenge.tenantId,
          userId: challenge.userId,
          action: "PASSWORD_RESET_COMPLETED",
          entityType: "password_recovery_request",
          entityId: challenge.recoveryRequestId
        }
      });
      return true;
    });

    if (!completed) {
      throw recoveryError("INVALID_OR_EXPIRED_RECOVERY_CODE", "The recovery code is invalid or expired.");
    }

    return { message: PUBLIC_RESET_MESSAGE };
  }

  async listAdmin(input: { page?: number; pageSize?: number; status?: PasswordRecoveryRequestStatus }) {
    return this.repository.listAdmin({ page: input.page ?? 1, pageSize: input.pageSize ?? 25, status: input.status });
  }

  async adminDetail(requestId: string) {
    const detail = await this.repository.getAdminDetail(requestId);
    if (!detail) throw recoveryError("RECOVERY_REQUEST_NOT_FOUND", "Recovery request not found.", 404);
    return detail;
  }

  async verifyByAdmin(requestId: string, input: { verificationConfirmed: true; verificationNote?: string }, meta: AdminMeta) {
    await prisma.$transaction(async (tx) => {
      const request = await this.lockRequest(tx, requestId);
      if (request.status === "VERIFIED") return;
      if (request.status !== "PENDING") {
        throw recoveryError("RECOVERY_REQUEST_INVALID_STATE", "Recovery request cannot be verified in its current state.", 409);
      }

      const updated = await tx.$executeRaw(Prisma.sql`
        UPDATE "PasswordRecoveryRequest"
        SET "status" = 'VERIFIED'::"PasswordRecoveryRequestStatus",
            "reviewedByAdminId" = ${meta.platformAdminId}::uuid,
            "reviewedAt" = NOW(),
            "verificationNote" = ${input.verificationNote ?? null},
            "updatedAt" = NOW()
        WHERE "id" = ${requestId}::uuid AND "status" = 'PENDING'::"PasswordRecoveryRequestStatus"
      `);
      if (updated !== 1) throw recoveryError("RECOVERY_REQUEST_INVALID_STATE", "Recovery request changed while it was being verified.", 409);
      await this.platformAuditTx(tx, meta, request, requestId, "PASSWORD_RECOVERY_IDENTITY_VERIFIED");
    });
    return this.adminDetail(requestId);
  }

  async generateAdminCode(requestId: string, meta: AdminMeta, expiryHours = DEFAULT_EXPIRY_HOURS) {
    const secret = getRecoverySecret();
    const temporaryRecoveryCode = generateRecoveryCode();
    const codeDigest = digestCode(temporaryRecoveryCode, secret);
    const challengeId = randomUUID();
    const expiresAt = new Date(Date.now() + expiryHours * 60 * 60 * 1000);

    await prisma.$transaction(async (tx) => {
      const request = await this.lockRequest(tx, requestId);
      if (!["VERIFIED", "CODE_ISSUED"].includes(request.status)) {
        throw recoveryError("RECOVERY_REQUEST_INVALID_STATE", "Verify the recovery request before generating a code.", 409);
      }

      const user = await tx.user.findFirst({
        where: { id: request.userId, deletedAt: null, status: "ACTIVE", tenant: { status: "ACTIVE", deletedAt: null } },
        select: { id: true }
      });
      if (!user) throw recoveryError("RECOVERY_UNAVAILABLE", "The target account is no longer eligible for recovery.", 409);

      await tx.$executeRaw(Prisma.sql`
        UPDATE "PasswordRecoveryChallenge"
        SET "supersededAt" = NOW(), "updatedAt" = NOW()
        WHERE "userId" = ${request.userId}::uuid AND "consumedAt" IS NULL AND "supersededAt" IS NULL
      `);
      await tx.$executeRaw(Prisma.sql`
        INSERT INTO "PasswordRecoveryChallenge"
          ("id", "recoveryRequestId", "userId", "type", "codeDigest", "expiresAt", "attemptCount", "maxAttempts", "generatedByAdminId", "createdAt", "updatedAt")
        VALUES
          (${challengeId}::uuid, ${requestId}::uuid, ${request.userId}::uuid, 'ADMIN_TEMP_CODE'::"PasswordRecoveryChallengeType", ${codeDigest}, ${expiresAt}, 0, ${DEFAULT_MAX_ATTEMPTS}, ${meta.platformAdminId}::uuid, NOW(), NOW())
      `);
      const updated = await tx.$executeRaw(Prisma.sql`
        UPDATE "PasswordRecoveryRequest"
        SET "status" = 'CODE_ISSUED'::"PasswordRecoveryRequestStatus", "updatedAt" = NOW()
        WHERE "id" = ${requestId}::uuid
          AND "status" IN ('VERIFIED'::"PasswordRecoveryRequestStatus", 'CODE_ISSUED'::"PasswordRecoveryRequestStatus")
      `);
      if (updated !== 1) throw recoveryError("RECOVERY_REQUEST_INVALID_STATE", "Recovery request changed while generating a code.", 409);
      await this.platformAuditTx(tx, meta, request, requestId, "PASSWORD_RECOVERY_CODE_GENERATED", { challengeId, expiresAt: expiresAt.toISOString() });
    });

    return { temporaryRecoveryCode, challengeId, expiresAt };
  }

  async recordManualShare(requestId: string, input: { channel: ManualShareChannel; challengeId: string }, meta: AdminMeta) {
    await prisma.$transaction(async (tx) => {
      const request = await this.lockRequest(tx, requestId);
      if (request.status !== "CODE_ISSUED") {
        throw recoveryError("RECOVERY_REQUEST_INVALID_STATE", "There is no active recovery code to mark as shared.", 409);
      }
      const updated = await tx.$executeRaw(Prisma.sql`
        UPDATE "PasswordRecoveryChallenge"
        SET "deliveryChannel" = ${input.channel}, "sharedAt" = NOW(), "updatedAt" = NOW()
        WHERE "recoveryRequestId" = ${requestId}::uuid
          AND "id" = ${input.challengeId}::uuid
          AND "consumedAt" IS NULL
          AND "supersededAt" IS NULL
          AND "lockedAt" IS NULL
          AND "expiresAt" > NOW()
      `);
      if (updated !== 1) throw recoveryError("RECOVERY_REQUEST_INVALID_STATE", "That recovery code is no longer active. Refresh before recording delivery.", 409);
      await this.platformAuditTx(tx, meta, request, requestId, "PASSWORD_RECOVERY_CODE_SHARED", { channel: input.channel, challengeId: input.challengeId });
    });
    return this.adminDetail(requestId);
  }

  async rejectByAdmin(requestId: string, reason: string, meta: AdminMeta) {
    await prisma.$transaction(async (tx) => {
      const request = await this.lockRequest(tx, requestId);
      if (!["PENDING", "VERIFIED"].includes(request.status)) {
        throw recoveryError("RECOVERY_REQUEST_INVALID_STATE", "Recovery request cannot be rejected in its current state.", 409);
      }
      const updated = await tx.$executeRaw(Prisma.sql`
        UPDATE "PasswordRecoveryRequest"
        SET "status" = 'REJECTED'::"PasswordRecoveryRequestStatus", "rejectedAt" = NOW(), "rejectionReason" = ${reason}, "updatedAt" = NOW()
        WHERE "id" = ${requestId}::uuid
          AND "status" IN ('PENDING'::"PasswordRecoveryRequestStatus", 'VERIFIED'::"PasswordRecoveryRequestStatus")
      `);
      if (updated !== 1) throw recoveryError("RECOVERY_REQUEST_INVALID_STATE", "Recovery request changed while it was being rejected.", 409);
      await this.platformAuditTx(tx, meta, request, requestId, "PASSWORD_RECOVERY_REJECTED", { reason });
    });
    return this.adminDetail(requestId);
  }

  async cancelByAdmin(requestId: string, reason: string, meta: AdminMeta) {
    await prisma.$transaction(async (tx) => {
      const request = await this.lockRequest(tx, requestId);
      if (!["PENDING", "VERIFIED", "CODE_ISSUED"].includes(request.status)) {
        throw recoveryError("RECOVERY_REQUEST_INVALID_STATE", "Recovery request cannot be cancelled in its current state.", 409);
      }

      await tx.$executeRaw(Prisma.sql`
        UPDATE "PasswordRecoveryChallenge" SET "supersededAt" = NOW(), "updatedAt" = NOW()
        WHERE "recoveryRequestId" = ${requestId}::uuid AND "consumedAt" IS NULL AND "supersededAt" IS NULL
      `);
      const cancelled = await tx.$executeRaw(Prisma.sql`
        UPDATE "PasswordRecoveryRequest"
        SET "status" = 'CANCELLED'::"PasswordRecoveryRequestStatus", "cancelledAt" = NOW(), "rejectionReason" = ${reason}, "updatedAt" = NOW()
        WHERE "id" = ${requestId}::uuid
          AND "status" IN ('PENDING'::"PasswordRecoveryRequestStatus", 'VERIFIED'::"PasswordRecoveryRequestStatus", 'CODE_ISSUED'::"PasswordRecoveryRequestStatus")
      `);
      if (cancelled !== 1) throw recoveryError("RECOVERY_REQUEST_INVALID_STATE", "Recovery request changed while it was being cancelled.", 409);
      await this.platformAuditTx(tx, meta, request, requestId, "PASSWORD_RECOVERY_CANCELLED", { reason });
    });
    return this.adminDetail(requestId);
  }

  private async lockRequest(tx: Prisma.TransactionClient, requestId: string): Promise<LockedRecoveryRequest> {
    const rows = await tx.$queryRaw<LockedRecoveryRequest[]>(Prisma.sql`
      SELECT "userId", "tenantId", "status"
      FROM "PasswordRecoveryRequest"
      WHERE "id" = ${requestId}::uuid
      FOR UPDATE
    `);
    const request = rows[0];
    if (!request) throw recoveryError("RECOVERY_REQUEST_NOT_FOUND", "Recovery request not found.", 404);
    return request;
  }

  private async platformAuditTx(
    tx: Prisma.TransactionClient,
    meta: AdminMeta,
    request: Pick<LockedRecoveryRequest, "tenantId">,
    requestId: string,
    action: string,
    newValue?: Record<string, unknown>
  ) {
    await tx.platformAdminAuditLog.create({
      data: {
        platformAdminId: meta.platformAdminId,
        tenantId: request.tenantId ?? undefined,
        action,
        entityType: "password_recovery_request",
        entityId: requestId,
        newValue: newValue as Prisma.InputJsonValue | undefined,
        correlationId: meta.correlationId,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent
      }
    });
  }
}
