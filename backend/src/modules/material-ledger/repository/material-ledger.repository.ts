import { Prisma } from "@prisma/client";
import { prisma } from "../../../core/prisma/client";

export type MaterialLedgerTypeFilter =
  | "PURCHASE_IN"
  | "PRODUCTION_OUT"
  | "ADJUSTMENT"
  | "DAMAGE"
  | "MATERIAL_SALE_OUT"
  | "MATERIAL_SALE_REVERSAL_IN";

type MaterialLedgerRow = {
  id: string;
  tenantId: string;
  plantId: string;
  materialId: string;
  ledgerType: MaterialLedgerTypeFilter;
  referenceType: string;
  referenceId: string | null;
  quantity: Prisma.Decimal;
  balanceAfter: Prisma.Decimal;
  notes: string | null;
  createdBy: string;
  createdAt: Date;
  plantName: string;
  materialName: string;
  unitId: string;
  unitName: string;
  unitCode: string;
  createdByName: string;
  unitCostSnapshot: Prisma.Decimal | null;
  valueDelta: Prisma.Decimal | null;
  balanceValueAfter: Prisma.Decimal | null;
  costMethod: string | null;
  costTrusted: boolean | null;
};

export class MaterialLedgerRepository {
  async list(input: {
    tenantId: string;
    plantId?: string;
    plantIds?: string[];
    materialId?: string;
    ledgerType?: MaterialLedgerTypeFilter;
    page?: number;
    pageSize?: number;
  }) {
    const page = input.page ?? 1;
    const pageSize = input.pageSize ?? 50;
    const offset = (page - 1) * pageSize;

    const plantFilter = input.plantId
      ? Prisma.sql`AND l."plantId" = ${input.plantId}::uuid`
      : input.plantIds?.length
        ? Prisma.sql`AND l."plantId" IN (${Prisma.join(input.plantIds.map((id) => Prisma.sql`${id}::uuid`))})`
        : Prisma.empty;
    const materialFilter = input.materialId
      ? Prisma.sql`AND l."materialId" = ${input.materialId}::uuid`
      : Prisma.empty;
    const ledgerFilter = input.ledgerType
      ? Prisma.sql`AND l."ledgerType"::text = ${input.ledgerType}`
      : Prisma.empty;

    // Cast enum columns to text so the API remains forward-compatible with additive
    // PostgreSQL enum values introduced by E10 even before a generated Prisma client
    // is refreshed. Value-ledger columns are joined by the authoritative source ledger id.
    const rows = await prisma.$queryRaw<MaterialLedgerRow[]>(Prisma.sql`
      SELECT
        l."id", l."tenantId", l."plantId", l."materialId",
        l."ledgerType"::text AS "ledgerType",
        l."referenceType"::text AS "referenceType",
        l."referenceId", l."quantity", l."balanceAfter", l."notes", l."createdBy", l."createdAt",
        p."name" AS "plantName",
        m."name" AS "materialName",
        u."id" AS "unitId", u."name" AS "unitName", u."code" AS "unitCode",
        usr."fullName" AS "createdByName",
        v."unitCostSnapshot", v."valueDelta", v."balanceValueAfter", v."costMethod", v."isTrusted" AS "costTrusted"
      FROM "MaterialStockLedger" l
      JOIN "Plant" p ON p."id" = l."plantId" AND p."tenantId" = l."tenantId"
      JOIN "MaterialType" m ON m."id" = l."materialId" AND m."tenantId" = l."tenantId"
      JOIN "Unit" u ON u."id" = m."unitId" AND u."tenantId" = l."tenantId"
      JOIN "User" usr ON usr."id" = l."createdBy" AND usr."tenantId" = l."tenantId"
      LEFT JOIN "InventoryValueLedger" v ON v."sourceMaterialLedgerId" = l."id"
      WHERE l."tenantId" = ${input.tenantId}::uuid
        ${plantFilter}
        ${materialFilter}
        ${ledgerFilter}
      ORDER BY l."createdAt" DESC, l."id" DESC
      OFFSET ${offset}
      LIMIT ${pageSize}
    `);

    return rows.map((row) => ({
      id: row.id,
      tenantId: row.tenantId,
      plantId: row.plantId,
      materialId: row.materialId,
      ledgerType: row.ledgerType,
      referenceType: row.referenceType,
      referenceId: row.referenceId,
      quantity: row.quantity,
      balanceAfter: row.balanceAfter,
      notes: row.notes,
      createdBy: row.createdBy,
      createdAt: row.createdAt,
      unitCostSnapshot: row.unitCostSnapshot,
      valueDelta: row.valueDelta,
      balanceValueAfter: row.balanceValueAfter,
      costMethod: row.costMethod,
      costTrusted: row.costTrusted,
      plant: { id: row.plantId, name: row.plantName },
      material: {
        id: row.materialId,
        name: row.materialName,
        unitId: row.unitId,
        unit: { id: row.unitId, name: row.unitName, code: row.unitCode }
      },
      createdByUser: { id: row.createdBy, fullName: row.createdByName }
    }));
  }
}
