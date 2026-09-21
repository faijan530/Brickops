import { Prisma } from "@prisma/client";
import { prisma } from "../../../core/prisma/client";

export type NotificationOutboxWorkerRow = {
  id: string;
  tenantId: string;
  eventCode: string;
  aggregateType: string;
  aggregateId: string;
  payload: unknown;
  status: "PENDING" | "PROCESSING" | "COMPLETED" | "FAILED";
  attempts: number;
  availableAt: Date;
  processedAt: Date | null;
  lastErrorCode: string | null;
  dedupeKey: string;
  createdAt: Date;
  updatedAt: Date;
};

const MAX_OUTBOX_ATTEMPTS = 8;

export function outboxRetryDelayMs(attemptCount: number) {
  const attempt = Math.max(1, Math.min(MAX_OUTBOX_ATTEMPTS, Math.trunc(attemptCount)));
  return Math.min(60 * 60_000, 30_000 * (2 ** (attempt - 1)));
}

export class NotificationOutboxRepository {
  async claimBatch(limit = 25) {
    const batchSize = Math.max(1, Math.min(100, Math.trunc(limit)));
    return prisma.$transaction(async (tx) => tx.$queryRaw<NotificationOutboxWorkerRow[]>(Prisma.sql`
      WITH candidates AS (
        SELECT "id"
        FROM "NotificationOutbox"
        WHERE "attempts" < ${MAX_OUTBOX_ATTEMPTS}
          AND (
            (
              "status" IN ('PENDING'::"NotificationOutboxStatus", 'FAILED'::"NotificationOutboxStatus")
              AND "availableAt" <= CURRENT_TIMESTAMP
            )
            OR (
              "status" = 'PROCESSING'::"NotificationOutboxStatus"
              AND "updatedAt" < CURRENT_TIMESTAMP - INTERVAL '5 minutes'
            )
          )
        ORDER BY "availableAt" ASC, "createdAt" ASC, "id" ASC
        FOR UPDATE SKIP LOCKED
        LIMIT ${batchSize}
      )
      UPDATE "NotificationOutbox" o
      SET
        "status" = 'PROCESSING'::"NotificationOutboxStatus",
        "attempts" = o."attempts" + 1,
        "updatedAt" = CURRENT_TIMESTAMP
      FROM candidates c
      WHERE o."id" = c."id"
      RETURNING
        o."id", o."tenantId", o."eventCode", o."aggregateType", o."aggregateId",
        o."payload", o."status"::text AS "status", o."attempts", o."availableAt",
        o."processedAt", o."lastErrorCode", o."dedupeKey", o."createdAt", o."updatedAt"
    `));
  }

  async markCompleted(outboxId: string) {
    await prisma.$executeRaw(Prisma.sql`
      UPDATE "NotificationOutbox"
      SET
        "status" = 'COMPLETED'::"NotificationOutboxStatus",
        "processedAt" = CURRENT_TIMESTAMP,
        "lastErrorCode" = NULL,
        "updatedAt" = CURRENT_TIMESTAMP
      WHERE "id" = ${outboxId}::uuid
        AND "status" = 'PROCESSING'::"NotificationOutboxStatus"
    `);
  }

  async markFailed(input: {
    outboxId: string;
    attemptCount: number;
    errorCode: string;
    transient: boolean;
  }) {
    const canRetry = input.transient && input.attemptCount < MAX_OUTBOX_ATTEMPTS;
    const nextAvailableAt = canRetry
      ? new Date(Date.now() + outboxRetryDelayMs(input.attemptCount))
      : new Date();

    await prisma.$executeRaw(Prisma.sql`
      UPDATE "NotificationOutbox"
      SET
        "status" = 'FAILED'::"NotificationOutboxStatus",
        "lastErrorCode" = ${input.errorCode.slice(0, 160)},
        "availableAt" = ${nextAvailableAt},
        "attempts" = CASE
          WHEN ${canRetry} THEN "attempts"
          ELSE GREATEST("attempts", ${MAX_OUTBOX_ATTEMPTS})
        END,
        "updatedAt" = CURRENT_TIMESTAMP
      WHERE "id" = ${input.outboxId}::uuid
        AND "status" = 'PROCESSING'::"NotificationOutboxStatus"
    `);
  }
}

export const notificationOutboxRepository = new NotificationOutboxRepository();
