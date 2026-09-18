import { randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "../../../core/prisma/client";

type NotificationRow = {
  id: string;
  eventType: string;
  category: string;
  title: string;
  message: string;
  priority: string;
  referenceType: string | null;
  referenceId: string | null;
  webPath: string | null;
  mobilePath: string | null;
  actorUserId: string | null;
  metadata: unknown;
  createdAt: Date;
  seenAt: Date | null;
  readAt: Date | null;
};

export class NotificationsRepository {
  async create(input: {
    tenantId: string;
    plantId?: string;
    eventType: string;
    category: string;
    title: string;
    message: string;
    priority: string;
    referenceType?: string;
    referenceId?: string;
    webPath?: string;
    mobilePath?: string;
    actorUserId?: string;
    metadata?: unknown;
    dedupeKey?: string;
    recipientUserIds: string[];
  }): Promise<{ id: string; created: boolean }> {
    const proposedId = randomUUID();

    return prisma.$transaction(async (tx) => {
      const inserted = await tx.$queryRaw<Array<{ id: string }>>\`
        INSERT INTO "Notification" (
          "id", "tenantId", "plantId", "eventType", "category", "title", "message", "priority",
          "referenceType", "referenceId", "webPath", "mobilePath", "actorUserId", "metadata", "dedupeKey"
        ) VALUES (
          \${proposedId}::uuid, \${input.tenantId}::uuid, \${input.plantId ?? null}::uuid, \${input.eventType}, \${input.category},
          \${input.title}, \${input.message}, \${input.priority}, \${input.referenceType ?? null},
          \${input.referenceId ?? null}::uuid, \${input.webPath ?? null}, \${input.mobilePath ?? null},
          \${input.actorUserId ?? null}::uuid, \${JSON.stringify(input.metadata ?? {})}::jsonb, \${input.dedupeKey ?? null}
        )
        ON CONFLICT ("tenantId", "dedupeKey") DO NOTHING
        RETURNING "id"
      \`;

      let notificationId = inserted[0]?.id;
      const created = Boolean(notificationId);

      if (!notificationId && input.dedupeKey) {
        const existing = await tx.$queryRaw<Array<{ id: string }>>\`
          SELECT "id"
          FROM "Notification"
          WHERE "tenantId" = \${input.tenantId}::uuid
            AND "dedupeKey" = \${input.dedupeKey}
          LIMIT 1
        \`;
        notificationId = existing[0]?.id;
      }

      if (!notificationId) {
        throw new Error("Notification persistence failed to return an identity");
      }

      for (const userId of input.recipientUserIds) {
        await tx.$executeRaw\`
          INSERT INTO "NotificationRecipient" ("id", "tenantId", "notificationId", "userId")
          VALUES (\${randomUUID()}::uuid, \${input.tenantId}::uuid, \${notificationId}::uuid, \${userId}::uuid)
          ON CONFLICT ("notificationId", "userId") DO NOTHING
        \`;
      }

      return { id: notificationId, created };
    });
  }

  list(input: { tenantId: string; userId: string; unreadOnly?: boolean; page: number; pageSize: number }) {
    const offset = (input.page - 1) * input.pageSize;
    if (input.unreadOnly) {
      return prisma.$queryRaw<NotificationRow[]>`
        SELECT n."id", n."eventType", n."category", n."title", n."message", n."priority",
          n."referenceType", n."referenceId", n."webPath", n."mobilePath", n."actorUserId", n."metadata",
          n."createdAt", nr."seenAt", nr."readAt"
        FROM "NotificationRecipient" nr
        JOIN "Notification" n ON n."id" = nr."notificationId"
        WHERE nr."tenantId" = ${input.tenantId}::uuid AND nr."userId" = ${input.userId}::uuid
          AND nr."archivedAt" IS NULL AND nr."readAt" IS NULL
          AND (n."expiresAt" IS NULL OR n."expiresAt" > CURRENT_TIMESTAMP)
        ORDER BY n."createdAt" DESC, n."id" DESC
        LIMIT ${input.pageSize} OFFSET ${offset}
      `;
    }
    return prisma.$queryRaw<NotificationRow[]>`
      SELECT n."id", n."eventType", n."category", n."title", n."message", n."priority",
        n."referenceType", n."referenceId", n."webPath", n."mobilePath", n."actorUserId", n."metadata",
        n."createdAt", nr."seenAt", nr."readAt"
      FROM "NotificationRecipient" nr
      JOIN "Notification" n ON n."id" = nr."notificationId"
      WHERE nr."tenantId" = ${input.tenantId}::uuid AND nr."userId" = ${input.userId}::uuid
        AND nr."archivedAt" IS NULL
        AND (n."expiresAt" IS NULL OR n."expiresAt" > CURRENT_TIMESTAMP)
      ORDER BY n."createdAt" DESC, n."id" DESC
      LIMIT ${input.pageSize} OFFSET ${offset}
    `;
  }

  async unreadCount(tenantId: string, userId: string) {
    const rows = await prisma.$queryRaw<Array<{ count: bigint }>>`
      SELECT COUNT(*)::bigint AS "count"
      FROM "NotificationRecipient" nr
      JOIN "Notification" n ON n."id" = nr."notificationId"
      WHERE nr."tenantId" = ${tenantId}::uuid AND nr."userId" = ${userId}::uuid
        AND nr."archivedAt" IS NULL AND nr."readAt" IS NULL
        AND (n."expiresAt" IS NULL OR n."expiresAt" > CURRENT_TIMESTAMP)
    `;
    return Number(rows[0]?.count ?? 0);
  }

  markRead(tenantId: string, userId: string, notificationId: string, read: boolean) {
    return prisma.$executeRaw`
      UPDATE "NotificationRecipient"
      SET "readAt" = ${read ? new Date() : null}, "seenAt" = COALESCE("seenAt", CURRENT_TIMESTAMP)
      WHERE "tenantId" = ${tenantId}::uuid AND "userId" = ${userId}::uuid AND "notificationId" = ${notificationId}::uuid
    `;
  }

  markAllRead(tenantId: string, userId: string) {
    return prisma.$executeRaw`
      UPDATE "NotificationRecipient"
      SET "readAt" = CURRENT_TIMESTAMP, "seenAt" = COALESCE("seenAt", CURRENT_TIMESTAMP)
      WHERE "tenantId" = ${tenantId}::uuid AND "userId" = ${userId}::uuid AND "readAt" IS NULL AND "archivedAt" IS NULL
    `;
  }

  markSeen(tenantId: string, userId: string) {
    return prisma.$executeRaw`
      UPDATE "NotificationRecipient"
      SET "seenAt" = CURRENT_TIMESTAMP
      WHERE "tenantId" = ${tenantId}::uuid AND "userId" = ${userId}::uuid AND "seenAt" IS NULL AND "archivedAt" IS NULL
    `;
  }

  async listPreferences(tenantId: string, userId: string) {
    return prisma.$queryRaw<Array<{ category: string; inAppEnabled: boolean; pushEnabled: boolean; emailEnabled: boolean; smsEnabled: boolean; minimumPriority: string }>>`
      SELECT "category", "inAppEnabled", "pushEnabled", "emailEnabled", "smsEnabled", "minimumPriority"
      FROM "NotificationPreference"
      WHERE "tenantId" = ${tenantId}::uuid AND "userId" = ${userId}::uuid
      ORDER BY "category"
    `;
  }

  async listCategoryPreferences(tenantId: string, category: string) {
    return prisma.$queryRaw<Array<{ userId: string; inAppEnabled: boolean; pushEnabled: boolean; minimumPriority: string }>>`
      SELECT "userId", "inAppEnabled", "pushEnabled", "minimumPriority"
      FROM "NotificationPreference"
      WHERE "tenantId" = ${tenantId}::uuid AND "category" = ${category}
    `;
  }

  async listEnabledDevices(tenantId: string, userIds: string[]) {
    if (!userIds.length) return [];
    const ids = Prisma.join(userIds.map((id) => Prisma.sql`${id}::uuid`));
    return prisma.$queryRaw<Array<{ userId: string; token: string; platform: string; provider: string }>>(Prisma.sql`
      SELECT nd."userId", nd."token", nd."platform", nd."provider"
      FROM "NotificationDevice" nd
      JOIN "User" u
        ON u."id" = nd."userId"
       AND u."tenantId" = nd."tenantId"
      WHERE nd."tenantId" = ${tenantId}::uuid
        AND nd."enabled" = true
        AND u."status" = 'ACTIVE'
        AND u."deletedAt" IS NULL
        AND nd."userId" IN (${ids})
    `);
  }

  upsertPreference(input: { tenantId: string; userId: string; category: string; inAppEnabled: boolean; pushEnabled: boolean; emailEnabled: boolean; smsEnabled: boolean; minimumPriority: string }) {
    return prisma.$executeRaw`
      INSERT INTO "NotificationPreference" ("id", "tenantId", "userId", "category", "inAppEnabled", "pushEnabled", "emailEnabled", "smsEnabled", "minimumPriority", "updatedAt")
      VALUES (${randomUUID()}::uuid, ${input.tenantId}::uuid, ${input.userId}::uuid, ${input.category}, ${input.inAppEnabled}, ${input.pushEnabled}, ${input.emailEnabled}, ${input.smsEnabled}, ${input.minimumPriority}, CURRENT_TIMESTAMP)
      ON CONFLICT ("userId", "category") DO UPDATE SET
        "inAppEnabled" = EXCLUDED."inAppEnabled", "pushEnabled" = EXCLUDED."pushEnabled",
        "emailEnabled" = EXCLUDED."emailEnabled", "smsEnabled" = EXCLUDED."smsEnabled",
        "minimumPriority" = EXCLUDED."minimumPriority", "updatedAt" = CURRENT_TIMESTAMP
    `;
  }

  registerDevice(input: { tenantId: string; userId: string; platform: string; provider: string; token: string }) {
    return prisma.$executeRaw`
      INSERT INTO "NotificationDevice" ("id", "tenantId", "userId", "platform", "provider", "token", "lastSeenAt", "updatedAt")
      VALUES (${randomUUID()}::uuid, ${input.tenantId}::uuid, ${input.userId}::uuid, ${input.platform}, ${input.provider}, ${input.token}, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
      ON CONFLICT ("token") DO UPDATE SET
        "tenantId" = EXCLUDED."tenantId", "userId" = EXCLUDED."userId", "platform" = EXCLUDED."platform",
        "provider" = EXCLUDED."provider", "enabled" = true, "lastSeenAt" = CURRENT_TIMESTAMP, "updatedAt" = CURRENT_TIMESTAMP
      WHERE ("NotificationDevice"."tenantId" = EXCLUDED."tenantId" AND "NotificationDevice"."userId" = EXCLUDED."userId")
         OR "NotificationDevice"."enabled" = false
    `;
  }

  disableDevice(tenantId: string, userId: string, token: string) {
    return prisma.$executeRaw`
      UPDATE "NotificationDevice" SET "enabled" = false, "updatedAt" = CURRENT_TIMESTAMP
      WHERE "tenantId" = ${tenantId}::uuid AND "userId" = ${userId}::uuid AND "token" = ${token}
    `;
  }
}
