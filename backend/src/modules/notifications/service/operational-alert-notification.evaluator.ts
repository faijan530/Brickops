import { prisma } from "../../../core/prisma/client";
import { enqueueNotificationIntent } from "./notification-outbox-event";
import { requestNotificationWorkerRun } from "./notification-workers";

function boundedBatch(value: number | undefined) {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? Math.min(parsed, 500) : 100;
}

export class OperationalAlertNotificationEvaluator {
  async runOnce(limit?: number) {
    const batchSize = boundedBatch(limit);
    const alerts = await prisma.alert.findMany({
      where: {
        isResolved: false,
        severity: { in: ["HIGH", "CRITICAL"] },
        createdAt: { gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) },
        tenant: { status: "ACTIVE", deletedAt: null },
        OR: [
          { plantId: null },
          { plant: { status: "ACTIVE", deletedAt: null } }
        ],
        NOT: {
          tenant: {
            notificationOutbox: {
              some: {}
            }
          }
        }
      },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      take: batchSize
    });

    let enqueued = 0;
    for (const alert of alerts) {
      const dedupeKey = `OPERATIONAL_ALERT:${alert.id}`;
      const existing = await prisma.notificationOutbox.findFirst({
        where: { tenantId: alert.tenantId, dedupeKey },
        select: { id: true }
      });
      if (existing) continue;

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
