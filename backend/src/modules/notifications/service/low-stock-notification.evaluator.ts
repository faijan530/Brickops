import { Prisma } from "@prisma/client";
import { prisma } from "../../../core/prisma/client";
import { getLowStockSeverity } from "../../low-stock/service/low-stock.utils";
import { notificationConditionRepository } from "../repository/notification-condition.repository";
import { enqueueNotificationIntent } from "./notification-outbox-event";
import { requestNotificationWorkerRun } from "./notification-workers";

type LowStockCandidate = {
  id: string;
  tenantId: string;
  plantId: string;
  materialName: string;
  unitCode: string;
  currentQuantity: Prisma.Decimal;
  lowStockThreshold: Prisma.Decimal;
};

type ClearCandidate = {
  tenantId: string;
  referenceId: string;
};

function boundedBatch(value: number | undefined) {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? Math.min(parsed, 500) : 100;
}

function lowStockMessage(input: {
  materialName: string;
  currentQuantity: number;
  threshold: number;
  unitCode: string;
  severity: "LOW" | "CRITICAL" | "OUT_OF_STOCK";
}) {
  if (input.severity === "OUT_OF_STOCK") {
    return `${input.materialName} is out of stock. Current quantity: ${input.currentQuantity} ${input.unitCode}.`;
  }
  return `${input.materialName} stock is ${input.severity === "CRITICAL" ? "critically low" : "low"}. Current quantity: ${input.currentQuantity} ${input.unitCode}; threshold: ${input.threshold} ${input.unitCode}.`;
}

export class LowStockNotificationEvaluator {
  async runOnce(limit?: number) {
    const batchSize = boundedBatch(limit);

    const lowRows = await prisma.$queryRaw<LowStockCandidate[]>(Prisma.sql`
      SELECT
        ms."id",
        ms."tenantId",
        ms."plantId",
        m."name" AS "materialName",
        u."code" AS "unitCode",
        ms."currentQuantity",
        ms."lowStockThreshold"
      FROM "MaterialStock" ms
      JOIN "Tenant" t
        ON t."id" = ms."tenantId"
       AND t."status" = 'ACTIVE'
       AND t."deletedAt" IS NULL
      JOIN "Plant" p
        ON p."id" = ms."plantId"
       AND p."tenantId" = ms."tenantId"
       AND p."status" = 'ACTIVE'
       AND p."deletedAt" IS NULL
      JOIN "MaterialType" m
        ON m."id" = ms."materialId"
       AND m."tenantId" = ms."tenantId"
       AND m."status" = 'ACTIVE'
       AND m."deletedAt" IS NULL
      JOIN "Unit" u
        ON u."id" = ms."unitId"
       AND u."tenantId" = ms."tenantId"
       AND u."status" = 'ACTIVE'
       AND u."deletedAt" IS NULL
      LEFT JOIN "NotificationConditionState" cs
        ON cs."tenantId" = ms."tenantId"
       AND cs."conditionType" = 'LOW_STOCK'
       AND cs."referenceType" = 'material_stock'
       AND cs."referenceId" = ms."id"
      WHERE ms."currentQuantity" < ms."lowStockThreshold"
         OR ms."currentQuantity" <= 0
      ORDER BY
        COALESCE(cs."lastEvaluatedAt", TIMESTAMP '1970-01-01 00:00:00') ASC,
        ms."updatedAt" ASC,
        ms."id" ASC
      LIMIT ${batchSize}
    `);

    let activated = 0;
    let unchanged = 0;

    for (const row of lowRows) {
      const currentQuantity = Number(row.currentQuantity ?? 0);
      const threshold = Number(row.lowStockThreshold ?? 0);
      const severity = getLowStockSeverity(currentQuantity, threshold);
      const result = await notificationConditionRepository.activate({
        tenantId: row.tenantId,
        plantId: row.plantId,
        conditionType: "LOW_STOCK",
        referenceType: "material_stock",
        referenceId: row.id,
        fingerprint: severity,
        onActivated: async (state, tx) => {
          const dedupeKey = ["LOW_STOCK", row.id, String(state.occurrence)].join(":");
          await enqueueNotificationIntent({
            notification: {
              tenantId: row.tenantId,
              plantId: row.plantId,
              eventType: "LOW_STOCK",
              category: "INVENTORY",
              title: severity === "OUT_OF_STOCK"
                ? "Material out of stock"
                : severity === "CRITICAL"
                  ? "Material stock critically low"
                  : "Material stock low",
              message: lowStockMessage({
                materialName: row.materialName,
                currentQuantity,
                threshold,
                unitCode: row.unitCode,
                severity
              }),
              priority: severity === "OUT_OF_STOCK" ? "URGENT" : severity === "CRITICAL" ? "HIGH" : "NORMAL",
              roleNames: ["Owner", "Manager", "Supervisor"],
              referenceType: "material_stock",
              referenceId: row.id,
              webPath: "/dashboard/inventory",
              mobilePath: "/inventory",
              metadata: {
                severity,
                occurrence: state.occurrence,
                currentQuantity,
                threshold,
                unitCode: row.unitCode
              },
              dedupeKey,
              includeActor: true
            },
            aggregateType: "material_stock",
            aggregateId: row.id,
            dedupeKey
          }, tx);
        }
      });

      if (result.activated) activated += 1;
      else unchanged += 1;
    }

    const clearRows = await prisma.$queryRaw<ClearCandidate[]>(Prisma.sql`
      SELECT
        cs."tenantId",
        cs."referenceId"
      FROM "NotificationConditionState" cs
      LEFT JOIN "MaterialStock" ms
        ON ms."id" = cs."referenceId"
       AND ms."tenantId" = cs."tenantId"
      LEFT JOIN "Tenant" t
        ON t."id" = cs."tenantId"
      LEFT JOIN "Plant" p
        ON p."id" = ms."plantId"
       AND p."tenantId" = ms."tenantId"
      LEFT JOIN "MaterialType" m
        ON m."id" = ms."materialId"
       AND m."tenantId" = ms."tenantId"
      LEFT JOIN "Unit" u
        ON u."id" = ms."unitId"
       AND u."tenantId" = ms."tenantId"
      WHERE cs."conditionType" = 'LOW_STOCK'
        AND cs."referenceType" = 'material_stock'
        AND cs."status" = 'ACTIVE'::"NotificationConditionStatus"
        AND (
          ms."id" IS NULL
          OR t."status" <> 'ACTIVE'
          OR t."deletedAt" IS NOT NULL
          OR p."id" IS NULL
          OR p."status" <> 'ACTIVE'
          OR p."deletedAt" IS NOT NULL
          OR m."id" IS NULL
          OR m."status" <> 'ACTIVE'
          OR m."deletedAt" IS NOT NULL
          OR u."id" IS NULL
          OR u."status" <> 'ACTIVE'
          OR u."deletedAt" IS NOT NULL
          OR NOT (ms."currentQuantity" < ms."lowStockThreshold" OR ms."currentQuantity" <= 0)
        )
      ORDER BY cs."lastEvaluatedAt" ASC, cs."id" ASC
      LIMIT ${batchSize}
    `);

    let cleared = 0;
    for (const row of clearRows) {
      const state = await notificationConditionRepository.clear({
        tenantId: row.tenantId,
        conditionType: "LOW_STOCK",
        referenceType: "material_stock",
        referenceId: row.referenceId
      });
      if (state) cleared += 1;
    }

    if (activated > 0) requestNotificationWorkerRun();

    return {
      evaluatedLow: lowRows.length,
      activated,
      unchanged,
      cleared
    };
  }
}

export const lowStockNotificationEvaluator = new LowStockNotificationEvaluator();
