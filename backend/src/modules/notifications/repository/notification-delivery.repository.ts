import { randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "../../../core/prisma/client";
import type { NotificationDeliveryChannel } from "../provider/notification-delivery.provider";

export type NotificationDeliveryRow = {
  id: string;
  tenantId: string;
  outboxId: string;
  notificationId: string | null;
  userId: string | null;
  channel: NotificationDeliveryChannel;
  destinationMasked: string | null;
  templateCode: string | null;
  locale: string | null;
  status: "PENDING" | "PROCESSING" | "SENT" | "DELIVERED" | "FAILED" | "CANCELLED";
  provider: string;
  providerMessageId: string | null;
  attemptCount: number;
  nextAttemptAt: Date | null;
  lastAttemptAt: Date | null;
  lastErrorCode: string | null;
  sentAt: Date | null;
  deliveredAt: Date | null;
  failedAt: Date | null;
  cancelledAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

export type NotificationDeliveryContext = NotificationDeliveryRow & {
  title: string;
  message: string;
  eventType: string;
  category: string;
  referenceType: string | null;
  referenceId: string | null;
  metadata: unknown;
  priority: "LOW" | "NORMAL" | "HIGH" | "URGENT";
  mobilePath: string | null;
  webPath: string | null;
};

const MAX_DELIVERY_ATTEMPTS = 5;

export function notificationRetryDelayMs(attemptCount: number) {
  const attempt = Math.max(1, Math.min(MAX_DELIVERY_ATTEMPTS, Math.trunc(attemptCount)));
  return Math.min(30 * 60_000, 30_000 * (2 ** (attempt - 1)));
}

export class NotificationDeliveryRepository {
  async ensure(input: {
    tenantId: string;
    outboxId: string;
    notificationId: string;
    userId: string;
    channel: NotificationDeliveryChannel;
    provider: string;
    destinationMasked?: string | null;
    templateCode?: string | null;
    locale?: string | null;
  }) {
    const rows = await prisma.$queryRaw<NotificationDeliveryRow[]>(Prisma.sql`
      INSERT INTO "NotificationDelivery" (
        "id", "tenantId", "outboxId", "notificationId", "userId",
        "channel", "destinationMasked", "templateCode", "locale",
        "status", "provider", "attemptCount", "nextAttemptAt",
        "createdAt", "updatedAt"
      )
      VALUES (
        ${randomUUID()}::uuid,
        ${input.tenantId}::uuid,
        ${input.outboxId}::uuid,
        ${input.notificationId}::uuid,
        ${input.userId}::uuid,
        ${input.channel}::"NotificationChannel",
        ${input.destinationMasked ?? null},
        ${input.templateCode ?? null},
        ${input.locale ?? null},
        'PENDING'::"NotificationDeliveryStatus",
        ${input.provider},
        0,
        CURRENT_TIMESTAMP,
        CURRENT_TIMESTAMP,
        CURRENT_TIMESTAMP
      )
      ON CONFLICT ("outboxId", "userId", "channel") DO UPDATE SET
        "notificationId" = COALESCE("NotificationDelivery"."notificationId", EXCLUDED."notificationId"),
        "updatedAt" = "NotificationDelivery"."updatedAt"
      RETURNING
        "id", "tenantId", "outboxId", "notificationId", "userId",
        "channel"::text AS "channel", "destinationMasked", "templateCode", "locale",
        "status"::text AS "status", "provider", "providerMessageId",
        "attemptCount", "nextAttemptAt", "lastAttemptAt", "lastErrorCode",
        "sentAt", "deliveredAt", "failedAt", "cancelledAt", "createdAt", "updatedAt"
    `);
    return rows[0]!;
  }

  async claimBatch(limit = 25) {
    const batchSize = Math.max(1, Math.min(100, Math.trunc(limit)));
    return prisma.$transaction(async (tx) => tx.$queryRaw<NotificationDeliveryRow[]>(Prisma.sql`
      WITH candidates AS (
        SELECT "id"
        FROM "NotificationDelivery"
        WHERE "attemptCount" < ${MAX_DELIVERY_ATTEMPTS}
          AND (
            (
              "status" = 'PENDING'::"NotificationDeliveryStatus"
              AND ("nextAttemptAt" IS NULL OR "nextAttemptAt" <= CURRENT_TIMESTAMP)
            )
            OR (
              "status" = 'FAILED'::"NotificationDeliveryStatus"
              AND "nextAttemptAt" IS NOT NULL
              AND "nextAttemptAt" <= CURRENT_TIMESTAMP
            )
            OR (
              "status" = 'PROCESSING'::"NotificationDeliveryStatus"
              AND "updatedAt" < CURRENT_TIMESTAMP - INTERVAL '5 minutes'
            )
          )
        ORDER BY COALESCE("nextAttemptAt", "createdAt") ASC, "createdAt" ASC, "id" ASC
        FOR UPDATE SKIP LOCKED
        LIMIT ${batchSize}
      )
      UPDATE "NotificationDelivery" d
      SET
        "status" = 'PROCESSING'::"NotificationDeliveryStatus",
        "attemptCount" = d."attemptCount" + 1,
        "lastAttemptAt" = CURRENT_TIMESTAMP,
        "updatedAt" = CURRENT_TIMESTAMP
      FROM candidates c
      WHERE d."id" = c."id"
      RETURNING
        d."id", d."tenantId", d."outboxId", d."notificationId", d."userId",
        d."channel"::text AS "channel", d."destinationMasked", d."templateCode", d."locale",
        d."status"::text AS "status", d."provider", d."providerMessageId",
        d."attemptCount", d."nextAttemptAt", d."lastAttemptAt", d."lastErrorCode",
        d."sentAt", d."deliveredAt", d."failedAt", d."cancelledAt", d."createdAt", d."updatedAt"
    `));
  }

  async context(deliveryId: string) {
    const rows = await prisma.$queryRaw<NotificationDeliveryContext[]>(Prisma.sql`
      SELECT
        d."id", d."tenantId", d."outboxId", d."notificationId", d."userId",
        d."channel"::text AS "channel", d."destinationMasked", d."templateCode", d."locale",
        d."status"::text AS "status", d."provider", d."providerMessageId",
        d."attemptCount", d."nextAttemptAt", d."lastAttemptAt", d."lastErrorCode",
        d."sentAt", d."deliveredAt", d."failedAt", d."cancelledAt", d."createdAt", d."updatedAt",
        n."title", n."message", n."eventType", n."category",
        n."referenceType", n."referenceId", n."metadata",
        n."priority", n."mobilePath", n."webPath"
      FROM "NotificationDelivery" d
      JOIN "Notification" n
        ON n."id" = d."notificationId"
       AND n."tenantId" = d."tenantId"
      WHERE d."id" = ${deliveryId}::uuid
      LIMIT 1
    `);
    return rows[0] ?? null;
  }

  async markSent(deliveryId: string, providerMessageId?: string | null) {
    await prisma.$executeRaw(Prisma.sql`
      UPDATE "NotificationDelivery"
      SET
        "status" = 'SENT'::"NotificationDeliveryStatus",
        "providerMessageId" = ${providerMessageId ?? null},
        "sentAt" = CURRENT_TIMESTAMP,
        "failedAt" = NULL,
        "lastErrorCode" = NULL,
        "nextAttemptAt" = NULL,
        "updatedAt" = CURRENT_TIMESTAMP
      WHERE "id" = ${deliveryId}::uuid
        AND "status" = 'PROCESSING'::"NotificationDeliveryStatus"
    `);
  }

  async markFailed(input: {
    deliveryId: string;
    attemptCount: number;
    errorCode: string;
    transient: boolean;
  }) {
    const canRetry = input.transient && input.attemptCount < MAX_DELIVERY_ATTEMPTS;
    const nextAttemptAt = canRetry
      ? new Date(Date.now() + notificationRetryDelayMs(input.attemptCount))
      : null;

    await prisma.$executeRaw(Prisma.sql`
      UPDATE "NotificationDelivery"
      SET
        "status" = 'FAILED'::"NotificationDeliveryStatus",
        "failedAt" = CURRENT_TIMESTAMP,
        "lastErrorCode" = ${input.errorCode.slice(0, 160)},
        "nextAttemptAt" = ${nextAttemptAt},
        "updatedAt" = CURRENT_TIMESTAMP
      WHERE "id" = ${input.deliveryId}::uuid
        AND "status" = 'PROCESSING'::"NotificationDeliveryStatus"
    `);
  }

  async markCancelled(deliveryId: string, errorCode: string) {
    await prisma.$executeRaw(Prisma.sql`
      UPDATE "NotificationDelivery"
      SET
        "status" = 'CANCELLED'::"NotificationDeliveryStatus",
        "cancelledAt" = CURRENT_TIMESTAMP,
        "lastErrorCode" = ${errorCode.slice(0, 160)},
        "nextAttemptAt" = NULL,
        "updatedAt" = CURRENT_TIMESTAMP
      WHERE "id" = ${deliveryId}::uuid
        AND "status" = 'PROCESSING'::"NotificationDeliveryStatus"
    `);
  }

  async updateMaskedDestination(deliveryId: string, masked: string | null) {
    await prisma.$executeRaw(Prisma.sql`
      UPDATE "NotificationDelivery"
      SET "destinationMasked" = ${masked}, "updatedAt" = CURRENT_TIMESTAMP
      WHERE "id" = ${deliveryId}::uuid
    `);
  }
}

export const notificationDeliveryRepository = new NotificationDeliveryRepository();
