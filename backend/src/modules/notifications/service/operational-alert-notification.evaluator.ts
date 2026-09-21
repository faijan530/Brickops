import { Prisma } from "@prisma/client";
import { prisma } from "../../../core/prisma/client";
import { enqueueNotificationIntent } from "./notification-outbox-event";
import { requestNotificationWorkerRun } from "./notification-workers";

type OperationalAlertCandidate = {
  id: string;
  tenantId: string;
  plantId: string | null;
  alertType: string;
  referenceType: string;
  referenceId: string | null;
  message: string;
  severity: "HIGH" | "CRITICAL";
};

function boundedBatch(value: number | undefined) {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? Math.min(parsed, 500) : 100;
}

export class OperationalAlertNotificationEvaluator {
  async runOnce(limit?: number) {
    const batchSize = boundedBatch(limit);
    const alerts = await prisma.$queryRaw<OperationalAlertCandidate[]>(Prisma.sql`
      SELECT
        a."id",
        a."tenantId",
        a."plantId",
        a."alertType",
        a."referenceType",
        a."referenceId",
        a."message",
        a."severity"::text AS "severity"
      FROM "Alert" a
      JOIN "Tenant" t
        ON t."id" = a."tenantId"
       AND t."status" = 'ACTIVE'
       AND t."deletedAt" IS NULL
      LEFT JOIN "Plant" p
        ON p."id" = a."plantId"
       AND p."tenantId" = a."tenantId"
      WHERE a."isResolved" = false
        AND a."severity" IN ('HIGH'::"AlertSeverity", 'CRITICAL'::"AlertSeverity")
        AND a."createdAt" >= CURRENT_TIMESTAMP - INTERVAL '30 days'
        AND (
          a."plantId" IS NULL
          OR (
            p."id" IS NOT NULL
            AND p."status" = 'ACTIVE'
            AND p."deletedAt" IS NULL
          )
        )
        AND NOT EXISTS (
          SELECT 1
          FROM "NotificationOutbox" o
          WHERE o."tenantId" = a."tenantId"
            AND o."dedupeKey" = ('OPERATIONAL_ALERT:' || a."id"::text)
        )
      ORDER BY a."createdAt" ASC, a."id" ASC
      LIMIT ${batchSize}
    `);

    let enqueued = 0;
    for (const alert of alerts) {
      const dedupeKey = `OPERATIONAL_ALERT:${alert.id}`;
      const lowStock = alert.alertType.toUpperCase().includes("STOCK");

      await enqueueNotificationIntent({
        notification: {
          tenantId: alert.tenantId,
          plantId: alert.plantId ?? undefined,
          eventType: `OPERATIONAL_ALERT_${alert.alertType}`,
          category: lowStock ? "INVENTORY" : "OPERATIONS",
          title: lowStock ? "Stock needs attention" : "Operational alert",
          message: alert.message,
          priority: alert.severity === "CRITICAL" ? "URGENT" : "HIGH",
          roleNames: ["Owner", "Manager", "Supervisor", "Accountant"],
          referenceType: "alert",
          referenceId: alert.id,
          webPath: "/dashboard/alerts",
          mobilePath: "/action-centre",
          metadata: {
            alertId: alert.id,
            alertType: alert.alertType,
            sourceReferenceType: alert.referenceType,
            sourceReferenceId: alert.referenceId
          },
          dedupeKey,
          includeActor: true
        },
        aggregateType: "alert",
        aggregateId: alert.id,
        dedupeKey
      });
      enqueued += 1;
    }

    if (enqueued > 0) requestNotificationWorkerRun();
    return { evaluated: alerts.length, enqueued };
  }
}

export const operationalAlertNotificationEvaluator = new OperationalAlertNotificationEvaluator();
