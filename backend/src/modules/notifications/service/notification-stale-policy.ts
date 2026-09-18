import { Prisma } from "@prisma/client";
import { prisma } from "../../../core/prisma/client";
import { getLowStockSeverity } from "../../low-stock/service/low-stock.utils";
import type { NotificationDeliveryContext } from "../repository/notification-delivery.repository";

type LowStockState = {
  occurrence: number;
  fingerprint: string | null;
  status: string;
  currentQuantity: Prisma.Decimal;
  lowStockThreshold: Prisma.Decimal;
};

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
}

export async function shouldCancelNotificationDelivery(context: NotificationDeliveryContext) {
  if (
    context.eventType !== "LOW_STOCK"
    || context.referenceType !== "material_stock"
    || !context.referenceId
  ) {
    return false;
  }

  const rows = await prisma.$queryRaw<LowStockState[]>(Prisma.sql`
    SELECT
      cs."occurrence",
      cs."fingerprint",
      cs."status"::text AS "status",
      ms."currentQuantity",
      ms."lowStockThreshold"
    FROM "NotificationConditionState" cs
    JOIN "MaterialStock" ms
      ON ms."id" = cs."referenceId"
     AND ms."tenantId" = cs."tenantId"
    JOIN "Tenant" t
      ON t."id" = cs."tenantId"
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
    WHERE cs."tenantId" = ${context.tenantId}::uuid
      AND cs."conditionType" = 'LOW_STOCK'
      AND cs."referenceType" = 'material_stock'
      AND cs."referenceId" = ${context.referenceId}::uuid
      AND cs."status" = 'ACTIVE'::"NotificationConditionStatus"
      AND (ms."currentQuantity" < ms."lowStockThreshold" OR ms."currentQuantity" <= 0)
    LIMIT 1
  `);

  const current = rows[0];
  if (!current) return true;

  const metadata = record(context.metadata);
  const expectedOccurrence = Number(metadata.occurrence);
  if (Number.isFinite(expectedOccurrence) && expectedOccurrence > 0 && expectedOccurrence !== current.occurrence) {
    return true;
  }

  const currentSeverity = getLowStockSeverity(
    Number(current.currentQuantity ?? 0),
    Number(current.lowStockThreshold ?? 0)
  );

  const expectedSeverity = typeof metadata.severity === "string" ? metadata.severity : null;
  if (expectedSeverity && expectedSeverity !== currentSeverity) return true;

  return current.fingerprint !== currentSeverity;
}
