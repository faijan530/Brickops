import { Prisma } from "@prisma/client";
import { randomUUID } from "node:crypto";
import { prisma } from "../../../core/prisma/client";

export type PasswordRecoveryRequestStatus =
  | "PENDING"
  | "VERIFIED"
  | "CODE_ISSUED"
  | "COMPLETED"
  | "REJECTED"
  | "EXPIRED"
  | "CANCELLED";

export type RecoveryRequestRow = {
  id: string;
  userId: string;
  tenantId: string | null;
  status: PasswordRecoveryRequestStatus;
  method: "ADMIN_ASSISTED" | "SMS_OTP" | "EMAIL_OTP";
  requestedAt: Date;
  reviewedByAdminId: string | null;
  reviewedAt: Date | null;
  verificationNote: string | null;
  rejectedAt: Date | null;
  rejectionReason: string | null;
  completedAt: Date | null;
  cancelledAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

export type RecoveryChallengeRow = {
  id: string;
  recoveryRequestId: string;
  userId: string;
  type: "ADMIN_TEMP_CODE" | "SMS_OTP" | "EMAIL_OTP";
  codeDigest: string;
  expiresAt: Date;
  attemptCount: number;
  maxAttempts: number;
  generatedByAdminId: string | null;
  deliveryChannel: string | null;
  sharedAt: Date | null;
  consumedAt: Date | null;
  supersededAt: Date | null;
  lockedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

export type RecoveryAdminListRow = RecoveryRequestRow & {
  fullName: string;
  mobile: string;
  email: string | null;
  businessName: string;
  challengeId: string | null;
  challengeExpiresAt: Date | null;
  challengeSharedAt: Date | null;
  challengeAttemptCount: number | null;
  challengeMaxAttempts: number | null;
};

const openStatuses = Prisma.sql`('PENDING'::"PasswordRecoveryRequestStatus", 'VERIFIED'::"PasswordRecoveryRequestStatus", 'CODE_ISSUED'::"PasswordRecoveryRequestStatus")`;

export class PasswordRecoveryRepository {
  findEligibleUserByMobile(mobile: string) {
    return prisma.user.findFirst({
      where: {
        mobile,
        deletedAt: null,
        status: "ACTIVE",
        tenant: { status: "ACTIVE", deletedAt: null }
      },
      select: { id: true, tenantId: true, mobile: true, fullName: true, email: true }
    });
  }

  async findOrCreateOpenRequest(userId: string, tenantId: string): Promise<{ request: RecoveryRequestRow | null; created: boolean }> {
    return prisma.$transaction(async (tx) => {
      // Serialize concurrent public recovery submissions without locking the User
      // row. State-changing recovery paths consistently lock Request -> Challenge;
      // avoiding User -> Request here prevents an inverted-lock deadlock with reset.
      const lockKey = `password-recovery-request:${userId}`;
      await tx.$queryRaw<Array<{ locked: number }>>(Prisma.sql`
        WITH lock_acquired AS MATERIALIZED (
          SELECT pg_advisory_xact_lock(hashtextextended(${lockKey}, 0))
        )
        SELECT 1::int AS "locked" FROM lock_acquired
      `);

      const eligible = await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
        SELECT u."id"
        FROM "User" u
        JOIN "Tenant" t ON t."id" = u."tenantId"
        WHERE u."id" = ${userId}::uuid
          AND u."tenantId" = ${tenantId}::uuid
          AND u."deletedAt" IS NULL
          AND u."status" = 'ACTIVE'::"EntityStatus"
          AND t."deletedAt" IS NULL
          AND t."status" = 'ACTIVE'::"EntityStatus"
        LIMIT 1
      `);
      if (!eligible[0]) return { request: null, created: false };

      const existing = await tx.$queryRaw<RecoveryRequestRow[]>(Prisma.sql`
        SELECT * FROM "PasswordRecoveryRequest"
        WHERE "userId" = ${userId}::uuid
          AND "status" IN ${openStatuses}
        ORDER BY "requestedAt" DESC
        LIMIT 1
        FOR UPDATE
      `);
      const openRequest = existing[0];

      if (openRequest) {
        if (openRequest.status === "PENDING") {
          const refreshed = await tx.$queryRaw<RecoveryRequestRow[]>(Prisma.sql`
            UPDATE "PasswordRecoveryRequest"
            SET "requestedAt" = NOW(), "updatedAt" = NOW()
            WHERE "id" = ${openRequest.id}::uuid
              AND "status" = 'PENDING'::"PasswordRecoveryRequestStatus"
            RETURNING *
          `);
          return { request: refreshed[0] ?? openRequest, created: false };
        }

        if (openRequest.status === "VERIFIED") {
          return { request: openRequest, created: false };
        }

        // CODE_ISSUED remains open only while at least one usable challenge exists.
        // Lock order stays Request -> Challenge, matching reset/cancel/regeneration.
        const usableChallenge = await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
          SELECT "id"
          FROM "PasswordRecoveryChallenge"
          WHERE "recoveryRequestId" = ${openRequest.id}::uuid
            AND "consumedAt" IS NULL
            AND "supersededAt" IS NULL
            AND "lockedAt" IS NULL
            AND "expiresAt" > NOW()
            AND "attemptCount" < "maxAttempts"
          ORDER BY "createdAt" DESC
          LIMIT 1
          FOR UPDATE
        `);
        if (usableChallenge[0]) return { request: openRequest, created: false };

        await tx.$executeRaw(Prisma.sql`
          UPDATE "PasswordRecoveryChallenge"
          SET "supersededAt" = COALESCE("supersededAt", NOW()), "updatedAt" = NOW()
          WHERE "recoveryRequestId" = ${openRequest.id}::uuid
            AND "consumedAt" IS NULL
        `);
        const expired = await tx.$executeRaw(Prisma.sql`
          UPDATE "PasswordRecoveryRequest"
          SET "status" = 'EXPIRED'::"PasswordRecoveryRequestStatus", "updatedAt" = NOW()
          WHERE "id" = ${openRequest.id}::uuid
            AND "status" = 'CODE_ISSUED'::"PasswordRecoveryRequestStatus"
        `);
        if (expired !== 1) {
          return { request: null, created: false };
        }
      }

      const id = randomUUID();
      const rows = await tx.$queryRaw<RecoveryRequestRow[]>(Prisma.sql`
        INSERT INTO "PasswordRecoveryRequest" ("id", "userId", "tenantId", "status", "method", "requestedAt", "createdAt", "updatedAt")
        VALUES (${id}::uuid, ${userId}::uuid, ${tenantId}::uuid, 'PENDING'::"PasswordRecoveryRequestStatus", 'ADMIN_ASSISTED'::"PasswordRecoveryMethod", NOW(), NOW(), NOW())
        RETURNING *
      `);
      return { request: rows[0] ?? null, created: true };
    });
  }

  async getRequest(id: string): Promise<RecoveryRequestRow | null> {
    const rows = await prisma.$queryRaw<RecoveryRequestRow[]>(Prisma.sql`
      SELECT * FROM "PasswordRecoveryRequest" WHERE "id" = ${id}::uuid LIMIT 1
    `);
    return rows[0] ?? null;
  }

  async getAdminDetail(id: string): Promise<RecoveryAdminListRow | null> {
    const rows = await prisma.$queryRaw<RecoveryAdminListRow[]>(Prisma.sql`
      SELECT r.*, u."fullName", u."mobile", u."email", t."businessName",
             c."challengeId", c."expiresAt" AS "challengeExpiresAt", c."sharedAt" AS "challengeSharedAt",
             c."attemptCount" AS "challengeAttemptCount", c."maxAttempts" AS "challengeMaxAttempts"
      FROM "PasswordRecoveryRequest" r
      JOIN "User" u ON u."id" = r."userId"
      JOIN "Tenant" t ON t."id" = u."tenantId"
      LEFT JOIN LATERAL (
        SELECT "id" AS "challengeId", "expiresAt", "sharedAt", "attemptCount", "maxAttempts"
        FROM "PasswordRecoveryChallenge"
        WHERE "recoveryRequestId" = r."id"
        ORDER BY "createdAt" DESC
        LIMIT 1
      ) c ON TRUE
      WHERE r."id" = ${id}::uuid
      LIMIT 1
    `);
    return rows[0] ?? null;
  }

  async listAdmin(input: { page: number; pageSize: number; status?: PasswordRecoveryRequestStatus }) {
    const offset = (input.page - 1) * input.pageSize;
    const statusFilter = input.status
      ? Prisma.sql`WHERE r."status" = ${input.status}::"PasswordRecoveryRequestStatus"`
      : Prisma.empty;
    const rows = await prisma.$queryRaw<RecoveryAdminListRow[]>(Prisma.sql`
      SELECT r.*, u."fullName", u."mobile", u."email", t."businessName",
             c."challengeId", c."expiresAt" AS "challengeExpiresAt", c."sharedAt" AS "challengeSharedAt",
             c."attemptCount" AS "challengeAttemptCount", c."maxAttempts" AS "challengeMaxAttempts"
      FROM "PasswordRecoveryRequest" r
      JOIN "User" u ON u."id" = r."userId"
      JOIN "Tenant" t ON t."id" = u."tenantId"
      LEFT JOIN LATERAL (
        SELECT "id" AS "challengeId", "expiresAt", "sharedAt", "attemptCount", "maxAttempts"
        FROM "PasswordRecoveryChallenge"
        WHERE "recoveryRequestId" = r."id"
        ORDER BY "createdAt" DESC
        LIMIT 1
      ) c ON TRUE
      ${statusFilter}
      ORDER BY r."requestedAt" DESC
      LIMIT ${input.pageSize} OFFSET ${offset}
    `);
    const counts = await prisma.$queryRaw<{ count: bigint }[]>(Prisma.sql`
      SELECT COUNT(*)::bigint AS count FROM "PasswordRecoveryRequest" r ${statusFilter}
    `);
    return { rows, total: Number(counts[0]?.count ?? 0), page: input.page, pageSize: input.pageSize };
  }

  async findLatestActiveChallengeForMobile(mobile: string): Promise<(RecoveryChallengeRow & { requestStatus: PasswordRecoveryRequestStatus; tenantId: string }) | null> {
    const rows = await prisma.$queryRaw<(RecoveryChallengeRow & { requestStatus: PasswordRecoveryRequestStatus; tenantId: string })[]>(Prisma.sql`
      SELECT c.*, r."status" AS "requestStatus", u."tenantId" AS "tenantId"
      FROM "PasswordRecoveryChallenge" c
      JOIN "PasswordRecoveryRequest" r ON r."id" = c."recoveryRequestId"
      JOIN "User" u ON u."id" = c."userId"
      JOIN "Tenant" t ON t."id" = u."tenantId"
      WHERE u."mobile" = ${mobile}
        AND u."deletedAt" IS NULL
        AND u."status" = 'ACTIVE'::"EntityStatus"
        AND t."deletedAt" IS NULL
        AND t."status" = 'ACTIVE'::"EntityStatus"
        AND r."status" = 'CODE_ISSUED'::"PasswordRecoveryRequestStatus"
        AND c."consumedAt" IS NULL
        AND c."supersededAt" IS NULL
      ORDER BY c."createdAt" DESC
      LIMIT 1
    `);
    return rows[0] ?? null;
  }
}
