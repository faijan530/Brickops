import { randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "../../../core/prisma/client";

export type NotificationConditionStateRow = {
  id: string;
  tenantId: string;
  plantId: string | null;
  conditionType: string;
  referenceType: string;
  referenceId: string;
  status: "ACTIVE" | "CLEARED";
  occurrence: number;
  fingerprint: string | null;
  activatedAt: Date | null;
  clearedAt: Date | null;
  lastEvaluatedAt: Date;
};

function conditionLockKey(input: {
  tenantId: string;
  conditionType: string;
  referenceType: string;
  referenceId: string;
}) {
  return [input.tenantId, input.conditionType, input.referenceType, input.referenceId].join(":");
}

export class NotificationConditionRepository {
  async activate(input: {
    tenantId: string;
    plantId?: string | null;
    conditionType: string;
    referenceType: string;
    referenceId: string;
    fingerprint: string;
    onActivated?: (state: NotificationConditionStateRow, tx: Prisma.TransactionClient) => Promise<void>;
  }, tx?: Prisma.TransactionClient) {
    if (tx) return this.activateWithTx(input, tx);
    return prisma.$transaction((transaction) => this.activateWithTx(input, transaction));
  }

  private async activateWithTx(input: {
    tenantId: string;
    plantId?: string | null;
    conditionType: string;
    referenceType: string;
    referenceId: string;
    fingerprint: string;
    onActivated?: (state: NotificationConditionStateRow, tx: Prisma.TransactionClient) => Promise<void>;
  }, tx: Prisma.TransactionClient) {
      const lockKey = conditionLockKey(input);
      await tx.$executeRaw(Prisma.sql`
        SELECT pg_advisory_xact_lock(hashtextextended(${lockKey}, 0))
      `);

      const existing = await tx.$queryRaw<NotificationConditionStateRow[]>(Prisma.sql`
        SELECT
          "id", "tenantId", "plantId", "conditionType", "referenceType", "referenceId",
          "status"::text AS "status", "occurrence", "fingerprint",
          "activatedAt", "clearedAt", "lastEvaluatedAt"
        FROM "NotificationConditionState"
        WHERE "tenantId" = ${input.tenantId}::uuid
          AND "conditionType" = ${input.conditionType}
          AND "referenceType" = ${input.referenceType}
          AND "referenceId" = ${input.referenceId}::uuid
        FOR UPDATE
      `);

      const current = existing[0];
      if (!current) {
        const rows = await tx.$queryRaw<NotificationConditionStateRow[]>(Prisma.sql`
          INSERT INTO "NotificationConditionState" (
            "id", "tenantId", "plantId", "conditionType", "referenceType", "referenceId",
            "status", "occurrence", "fingerprint", "activatedAt", "lastEvaluatedAt",
            "createdAt", "updatedAt"
          )
          VALUES (
            ${randomUUID()}::uuid,
            ${input.tenantId}::uuid,
            ${input.plantId ?? null}::uuid,
            ${input.conditionType},
            ${input.referenceType},
            ${input.referenceId}::uuid,
            'ACTIVE'::"NotificationConditionStatus",
            1,
            ${input.fingerprint},
            CURRENT_TIMESTAMP,
            CURRENT_TIMESTAMP,
            CURRENT_TIMESTAMP,
            CURRENT_TIMESTAMP
          )
          RETURNING
            "id", "tenantId", "plantId", "conditionType", "referenceType", "referenceId",
            "status"::text AS "status", "occurrence", "fingerprint",
            "activatedAt", "clearedAt", "lastEvaluatedAt"
        `);
        const state = rows[0]!;
        if (input.onActivated) await input.onActivated(state, tx);
        return { state, activated: true };
      }

      const activated = current.status !== "ACTIVE" || current.fingerprint !== input.fingerprint;
      const nextOccurrence = activated ? current.occurrence + 1 : current.occurrence;

      const rows = await tx.$queryRaw<NotificationConditionStateRow[]>(Prisma.sql`
        UPDATE "NotificationConditionState"
        SET
          "plantId" = ${input.plantId ?? null}::uuid,
          "status" = 'ACTIVE'::"NotificationConditionStatus",
          "occurrence" = ${nextOccurrence},
          "fingerprint" = ${input.fingerprint},
          "activatedAt" = CASE WHEN ${activated} THEN CURRENT_TIMESTAMP ELSE "activatedAt" END,
          "clearedAt" = CASE WHEN ${activated} THEN NULL ELSE "clearedAt" END,
          "lastEvaluatedAt" = CURRENT_TIMESTAMP,
          "updatedAt" = CURRENT_TIMESTAMP
        WHERE "id" = ${current.id}::uuid
        RETURNING
          "id", "tenantId", "plantId", "conditionType", "referenceType", "referenceId",
          "status"::text AS "status", "occurrence", "fingerprint",
          "activatedAt", "clearedAt", "lastEvaluatedAt"
      `);

      const state = rows[0]!;
      if (activated && input.onActivated) await input.onActivated(state, tx);
      return { state, activated };
  }
  async clear(input: {
    tenantId: string;
    conditionType: string;
    referenceType: string;
    referenceId: string;
  }, tx?: Prisma.TransactionClient) {
    if (tx) return this.clearWithTx(input, tx);
    return prisma.$transaction((transaction) => this.clearWithTx(input, transaction));
  }

  private async clearWithTx(input: {
    tenantId: string;
    conditionType: string;
    referenceType: string;
    referenceId: string;
  }, tx: Prisma.TransactionClient) {
      const lockKey = conditionLockKey(input);
      await tx.$executeRaw(Prisma.sql`
        SELECT pg_advisory_xact_lock(hashtextextended(${lockKey}, 0))
      `);

      const rows = await tx.$queryRaw<NotificationConditionStateRow[]>(Prisma.sql`
        UPDATE "NotificationConditionState"
        SET
          "status" = 'CLEARED'::"NotificationConditionStatus",
          "clearedAt" = CASE
            WHEN "status" = 'ACTIVE'::"NotificationConditionStatus" THEN CURRENT_TIMESTAMP
            ELSE "clearedAt"
          END,
          "lastEvaluatedAt" = CURRENT_TIMESTAMP,
          "updatedAt" = CURRENT_TIMESTAMP
        WHERE "tenantId" = ${input.tenantId}::uuid
          AND "conditionType" = ${input.conditionType}
          AND "referenceType" = ${input.referenceType}
          AND "referenceId" = ${input.referenceId}::uuid
        RETURNING
          "id", "tenantId", "plantId", "conditionType", "referenceType", "referenceId",
          "status"::text AS "status", "occurrence", "fingerprint",
          "activatedAt", "clearedAt", "lastEvaluatedAt"
      `);

      return rows[0] ?? null;
  }
}

export const notificationConditionRepository = new NotificationConditionRepository();
