-- P2A-E10: purchased material resale, moving weighted-average costing, and tenant business reset.
-- This migration is intentionally additive. Existing brick sales and Prisma models remain valid.

ALTER TYPE "MaterialStockLedgerType" ADD VALUE IF NOT EXISTS 'MATERIAL_SALE_OUT';
ALTER TYPE "MaterialStockLedgerType" ADD VALUE IF NOT EXISTS 'MATERIAL_SALE_REVERSAL_IN';
ALTER TYPE "InventoryReferenceType" ADD VALUE IF NOT EXISTS 'SALE';

-- Material invoice quantities can be decimal (kg/ton/bag fractions). Existing brick quantities remain whole by domain validation.
ALTER TABLE "InvoiceSnapshotItem"
  ALTER COLUMN "quantity" TYPE DECIMAL(14,3);

CREATE TABLE "MaterialCommerceConfig" (
  "id" UUID NOT NULL,
  "tenantId" UUID NOT NULL,
  "materialId" UUID NOT NULL,
  "isSellable" BOOLEAN NOT NULL DEFAULT false,
  "defaultSaleRate" DECIMAL(14,2),
  "salesDescription" TEXT,
  "hsnCode" TEXT,
  "defaultGstRate" DECIMAL(5,2),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "MaterialCommerceConfig_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "MaterialCommerceConfig_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "MaterialCommerceConfig_materialId_fkey" FOREIGN KEY ("materialId") REFERENCES "MaterialType"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "MaterialCommerceConfig_tenantId_materialId_key" ON "MaterialCommerceConfig"("tenantId", "materialId");
CREATE INDEX "MaterialCommerceConfig_tenantId_isSellable_idx" ON "MaterialCommerceConfig"("tenantId", "isSellable");

CREATE TABLE "MaterialInventoryValuation" (
  "id" UUID NOT NULL,
  "tenantId" UUID NOT NULL,
  "plantId" UUID NOT NULL,
  "materialId" UUID NOT NULL,
  "averageUnitCost" DECIMAL(14,4) NOT NULL DEFAULT 0,
  "inventoryValue" DECIMAL(18,4) NOT NULL DEFAULT 0,
  "costMethod" TEXT NOT NULL DEFAULT 'LEGACY_UNKNOWN',
  "isTrusted" BOOLEAN NOT NULL DEFAULT false,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "MaterialInventoryValuation_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "MaterialInventoryValuation_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "MaterialInventoryValuation_plantId_fkey" FOREIGN KEY ("plantId") REFERENCES "Plant"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "MaterialInventoryValuation_materialId_fkey" FOREIGN KEY ("materialId") REFERENCES "MaterialType"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "MaterialInventoryValuation_tenantId_plantId_materialId_key" ON "MaterialInventoryValuation"("tenantId", "plantId", "materialId");
CREATE INDEX "MaterialInventoryValuation_tenantId_materialId_idx" ON "MaterialInventoryValuation"("tenantId", "materialId");

CREATE TABLE "InventoryValueLedger" (
  "id" UUID NOT NULL,
  "tenantId" UUID NOT NULL,
  "plantId" UUID NOT NULL,
  "materialId" UUID NOT NULL,
  "movementType" TEXT NOT NULL,
  "referenceType" TEXT NOT NULL,
  "referenceId" UUID,
  "sourceMaterialLedgerId" UUID,
  "quantityDelta" DECIMAL(14,3) NOT NULL DEFAULT 0,
  "unitCostSnapshot" DECIMAL(14,4),
  "valueDelta" DECIMAL(18,4) NOT NULL DEFAULT 0,
  "balanceQuantityAfter" DECIMAL(14,3) NOT NULL DEFAULT 0,
  "balanceValueAfter" DECIMAL(18,4) NOT NULL DEFAULT 0,
  "costMethod" TEXT NOT NULL,
  "isTrusted" BOOLEAN NOT NULL DEFAULT false,
  "notes" TEXT,
  "createdBy" UUID,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "InventoryValueLedger_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "InventoryValueLedger_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "InventoryValueLedger_plantId_fkey" FOREIGN KEY ("plantId") REFERENCES "Plant"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "InventoryValueLedger_materialId_fkey" FOREIGN KEY ("materialId") REFERENCES "MaterialType"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "InventoryValueLedger_createdBy_fkey" FOREIGN KEY ("createdBy") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "InventoryValueLedger_sourceMaterialLedgerId_key" ON "InventoryValueLedger"("sourceMaterialLedgerId") WHERE "sourceMaterialLedgerId" IS NOT NULL;
CREATE INDEX "InventoryValueLedger_tenant_plant_material_created_idx" ON "InventoryValueLedger"("tenantId", "plantId", "materialId", "createdAt");
CREATE INDEX "InventoryValueLedger_reference_idx" ON "InventoryValueLedger"("tenantId", "referenceType", "referenceId");

CREATE TABLE "SaleMaterialItem" (
  "id" UUID NOT NULL,
  "tenantId" UUID NOT NULL,
  "saleId" UUID NOT NULL,
  "materialId" UUID NOT NULL,
  "unitId" UUID NOT NULL,
  "itemNameSnapshot" TEXT NOT NULL,
  "unitCodeSnapshot" TEXT,
  "quantity" DECIMAL(14,3) NOT NULL,
  "rate" DECIMAL(14,2) NOT NULL,
  "amount" DECIMAL(14,2) NOT NULL,
  "costUnitRateSnapshot" DECIMAL(14,4),
  "costAmountSnapshot" DECIMAL(18,4),
  "costMethodSnapshot" TEXT NOT NULL DEFAULT 'LEGACY_UNKNOWN',
  "costTrustedSnapshot" BOOLEAN NOT NULL DEFAULT false,
  "hsnCodeSnapshot" TEXT,
  "gstRateSnapshot" DECIMAL(5,2),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "SaleMaterialItem_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "SaleMaterialItem_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "SaleMaterialItem_saleId_fkey" FOREIGN KEY ("saleId") REFERENCES "Sale"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "SaleMaterialItem_materialId_fkey" FOREIGN KEY ("materialId") REFERENCES "MaterialType"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "SaleMaterialItem_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "Unit"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "SaleMaterialItem_tenant_sale_idx" ON "SaleMaterialItem"("tenantId", "saleId");
CREATE INDEX "SaleMaterialItem_tenant_material_created_idx" ON "SaleMaterialItem"("tenantId", "materialId", "createdAt");

CREATE TABLE "TenantDataResetJob" (
  "id" UUID NOT NULL,
  "tenantId" UUID NOT NULL,
  "scope" TEXT NOT NULL DEFAULT 'FULL_BUSINESS_RESET',
  "status" TEXT NOT NULL DEFAULT 'PREVIEWED',
  "reason" TEXT NOT NULL,
  "requestedByPlatformAdminId" UUID NOT NULL,
  "idempotencyKey" TEXT NOT NULL,
  "rowCountManifest" JSONB,
  "errorCode" TEXT,
  "requestedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "startedAt" TIMESTAMP(3),
  "completedAt" TIMESTAMP(3),
  "failedAt" TIMESTAMP(3),
  CONSTRAINT "TenantDataResetJob_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "TenantDataResetJob_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "TenantDataResetJob_requestedBy_fkey" FOREIGN KEY ("requestedByPlatformAdminId") REFERENCES "PlatformAdmin"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "TenantDataResetJob_tenant_idempotency_key" ON "TenantDataResetJob"("tenantId", "idempotencyKey");
CREATE INDEX "TenantDataResetJob_tenant_requested_idx" ON "TenantDataResetJob"("tenantId", "requestedAt");

-- Reconstruct a safe current valuation baseline for legacy stock.
-- Moving-average outbound movements do not change the average. If the current stock era began with a purchase,
-- the weighted average of purchase receipts in that era is deterministic. Otherwise we retain the existing
-- reference rate only as an explicitly untrusted legacy baseline.
WITH stock_base AS (
  SELECT
    s."tenantId",
    s."plantId",
    s."materialId",
    s."currentQuantity",
    s."unitRate",
    (
      SELECT MAX(l0."createdAt")
      FROM "MaterialStockLedger" l0
      WHERE l0."tenantId" = s."tenantId"
        AND l0."plantId" = s."plantId"
        AND l0."materialId" = s."materialId"
        AND l0."balanceAfter" = 0
    ) AS last_zero_at
  FROM "MaterialStock" s
), reconstructed AS (
  SELECT
    b.*,
    (
      SELECT l1."ledgerType"::text
      FROM "MaterialStockLedger" l1
      WHERE l1."tenantId" = b."tenantId"
        AND l1."plantId" = b."plantId"
        AND l1."materialId" = b."materialId"
        AND (b.last_zero_at IS NULL OR l1."createdAt" > b.last_zero_at)
      ORDER BY l1."createdAt" ASC, l1."id" ASC
      LIMIT 1
    ) AS first_movement_type,
    COALESCE((
      SELECT SUM(p."materialAmount")
      FROM "MaterialStockLedger" lp
      JOIN "MaterialPurchase" p ON p."id" = lp."referenceId"
      WHERE lp."tenantId" = b."tenantId"
        AND lp."plantId" = b."plantId"
        AND lp."materialId" = b."materialId"
        AND lp."ledgerType"::text = 'PURCHASE_IN'
        AND (b.last_zero_at IS NULL OR lp."createdAt" > b.last_zero_at)
    ), 0) AS purchase_value,
    COALESCE((
      SELECT SUM(lp."quantity")
      FROM "MaterialStockLedger" lp
      WHERE lp."tenantId" = b."tenantId"
        AND lp."plantId" = b."plantId"
        AND lp."materialId" = b."materialId"
        AND lp."ledgerType"::text = 'PURCHASE_IN'
        AND (b.last_zero_at IS NULL OR lp."createdAt" > b.last_zero_at)
    ), 0) AS purchase_qty
  FROM stock_base b
), calculated AS (
  SELECT
    r.*,
    CASE
      WHEN r."currentQuantity" = 0 THEN 0::numeric
      WHEN r.purchase_qty > 0 THEN r.purchase_value / r.purchase_qty
      WHEN r."unitRate" IS NOT NULL THEN r."unitRate"
      ELSE 0::numeric
    END AS avg_cost,
    (r.purchase_qty > 0 AND r.first_movement_type = 'PURCHASE_IN') AS trusted
  FROM reconstructed r
)
INSERT INTO "MaterialInventoryValuation" (
  "id", "tenantId", "plantId", "materialId", "averageUnitCost", "inventoryValue", "costMethod", "isTrusted", "updatedAt"
)
SELECT
  md5(random()::text || clock_timestamp()::text || c."materialId"::text)::uuid,
  c."tenantId",
  c."plantId",
  c."materialId",
  ROUND(c.avg_cost, 4),
  ROUND(c."currentQuantity" * c.avg_cost, 4),
  CASE
    WHEN c.trusted THEN 'MOVING_AVERAGE_RECONSTRUCTED'
    WHEN c."unitRate" IS NOT NULL THEN 'LEGACY_REFERENCE_BASELINE'
    ELSE 'LEGACY_UNKNOWN'
  END,
  c.trusted,
  CURRENT_TIMESTAMP
FROM calculated c
ON CONFLICT ("tenantId", "plantId", "materialId") DO NOTHING;

CREATE OR REPLACE FUNCTION brickops_sync_material_valuation()
RETURNS TRIGGER AS $$
DECLARE
  v_avg NUMERIC(14,4);
  v_value NUMERIC(18,4);
  v_method TEXT;
  v_trusted BOOLEAN;
  v_reference_rate NUMERIC(14,4);
  v_old_qty NUMERIC(14,3);
  v_receipt_value NUMERIC(18,4);
  v_delta NUMERIC(18,4);
  v_new_value NUMERIC(18,4);
  v_new_avg NUMERIC(14,4);
BEGIN
  SELECT "averageUnitCost", "inventoryValue", "costMethod", "isTrusted"
    INTO v_avg, v_value, v_method, v_trusted
  FROM "MaterialInventoryValuation"
  WHERE "tenantId" = NEW."tenantId"
    AND "plantId" = NEW."plantId"
    AND "materialId" = NEW."materialId"
  FOR UPDATE;

  IF NOT FOUND THEN
    SELECT COALESCE("unitRate", 0) INTO v_reference_rate
    FROM "MaterialStock"
    WHERE "tenantId" = NEW."tenantId"
      AND "plantId" = NEW."plantId"
      AND "materialId" = NEW."materialId";

    IF NEW."ledgerType"::text IN ('PRODUCTION_OUT', 'MATERIAL_SALE_OUT') THEN
      v_old_qty := NEW."balanceAfter" + ABS(NEW."quantity");
    ELSE
      v_old_qty := GREATEST(NEW."balanceAfter" - NEW."quantity", 0);
    END IF;

    v_avg := COALESCE(v_reference_rate, 0);
    v_value := ROUND(v_old_qty * v_avg, 4);
    v_method := CASE WHEN v_old_qty = 0 THEN 'MOVING_AVERAGE' WHEN v_avg > 0 THEN 'LEGACY_REFERENCE_BASELINE' ELSE 'LEGACY_UNKNOWN' END;
    v_trusted := (v_old_qty = 0);
  END IF;

  IF NEW."ledgerType"::text = 'PURCHASE_IN' THEN
    SELECT "materialAmount" INTO v_receipt_value
    FROM "MaterialPurchase"
    WHERE "id" = NEW."referenceId" AND "tenantId" = NEW."tenantId";
    IF v_receipt_value IS NULL THEN
      RAISE EXCEPTION 'P2AE10_PURCHASE_VALUE_NOT_FOUND';
    END IF;
    v_delta := ROUND(v_receipt_value, 4);
    IF NEW."balanceAfter" > 0 THEN
      v_new_avg := ROUND((v_value + v_delta) / NEW."balanceAfter", 4);
    ELSE
      v_new_avg := 0;
    END IF;
    IF v_trusted OR (v_value = 0 AND GREATEST(NEW."balanceAfter" - NEW."quantity", 0) = 0) THEN
      v_trusted := true;
      v_method := 'MOVING_AVERAGE';
    END IF;
  ELSIF NEW."ledgerType"::text IN ('PRODUCTION_OUT', 'MATERIAL_SALE_OUT') THEN
    v_delta := ROUND(-ABS(NEW."quantity") * v_avg, 4);
    v_new_avg := CASE WHEN NEW."balanceAfter" > 0 THEN v_avg ELSE 0 END;
  ELSIF NEW."ledgerType"::text = 'ADJUSTMENT' THEN
    v_delta := ROUND(NEW."quantity" * v_avg, 4);
    v_new_avg := CASE WHEN NEW."balanceAfter" > 0 THEN v_avg ELSE 0 END;
  ELSIF NEW."ledgerType"::text = 'MATERIAL_SALE_REVERSAL_IN' THEN
    SELECT COALESCE(SUM("costAmountSnapshot"), 0) INTO v_receipt_value
    FROM "SaleMaterialItem"
    WHERE "tenantId" = NEW."tenantId"
      AND "saleId" = NEW."referenceId"
      AND "materialId" = NEW."materialId";
    v_delta := ROUND(v_receipt_value, 4);
    v_new_avg := CASE WHEN NEW."balanceAfter" > 0 THEN ROUND((v_value + v_delta) / NEW."balanceAfter", 4) ELSE 0 END;
  ELSE
    RETURN NEW;
  END IF;

  v_new_value := ROUND(v_value + v_delta, 4);
  IF v_new_value < -0.02 THEN
    RAISE EXCEPTION 'P2AE10_NEGATIVE_INVENTORY_VALUE tenant=% plant=% material=% value=%', NEW."tenantId", NEW."plantId", NEW."materialId", v_new_value;
  END IF;
  IF ABS(v_new_value) < 0.02 OR NEW."balanceAfter" = 0 THEN
    v_new_value := 0;
    IF NEW."balanceAfter" = 0 THEN v_new_avg := 0; END IF;
  END IF;

  INSERT INTO "MaterialInventoryValuation" (
    "id", "tenantId", "plantId", "materialId", "averageUnitCost", "inventoryValue", "costMethod", "isTrusted", "updatedAt"
  ) VALUES (
    md5(random()::text || clock_timestamp()::text || NEW."id"::text)::uuid,
    NEW."tenantId", NEW."plantId", NEW."materialId", COALESCE(v_new_avg, 0), v_new_value, v_method, v_trusted, CURRENT_TIMESTAMP
  )
  ON CONFLICT ("tenantId", "plantId", "materialId") DO UPDATE SET
    "averageUnitCost" = EXCLUDED."averageUnitCost",
    "inventoryValue" = EXCLUDED."inventoryValue",
    "costMethod" = EXCLUDED."costMethod",
    "isTrusted" = EXCLUDED."isTrusted",
    "updatedAt" = CURRENT_TIMESTAMP;

  INSERT INTO "InventoryValueLedger" (
    "id", "tenantId", "plantId", "materialId", "movementType", "referenceType", "referenceId", "sourceMaterialLedgerId",
    "quantityDelta", "unitCostSnapshot", "valueDelta", "balanceQuantityAfter", "balanceValueAfter", "costMethod", "isTrusted", "notes", "createdBy"
  ) VALUES (
    md5(random()::text || clock_timestamp()::text || NEW."id"::text || 'value')::uuid,
    NEW."tenantId", NEW."plantId", NEW."materialId", NEW."ledgerType"::text, NEW."referenceType"::text, NEW."referenceId", NEW."id",
    CASE WHEN NEW."ledgerType"::text IN ('PRODUCTION_OUT', 'MATERIAL_SALE_OUT') THEN -ABS(NEW."quantity") ELSE NEW."quantity" END,
    CASE WHEN ABS(NEW."quantity") > 0 THEN ROUND(ABS(v_delta) / ABS(NEW."quantity"), 4) ELSE COALESCE(v_new_avg, v_avg, 0) END,
    v_delta, NEW."balanceAfter", v_new_value, v_method, v_trusted, NEW."notes", NEW."createdBy"
  ) ON CONFLICT ("sourceMaterialLedgerId") WHERE "sourceMaterialLedgerId" IS NOT NULL DO NOTHING;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS "MaterialStockLedger_sync_valuation" ON "MaterialStockLedger";
CREATE TRIGGER "MaterialStockLedger_sync_valuation"
AFTER INSERT ON "MaterialStockLedger"
FOR EACH ROW EXECUTE FUNCTION brickops_sync_material_valuation();

CREATE OR REPLACE FUNCTION brickops_reverse_deleted_purchase_valuation()
RETURNS TRIGGER AS $$
DECLARE
  v_delta NUMERIC(18,4);
  v_current_value NUMERIC(18,4);
  v_current_qty NUMERIC(14,3);
  v_new_value NUMERIC(18,4);
  v_new_avg NUMERIC(14,4);
BEGIN
  IF OLD."ledgerType"::text <> 'PURCHASE_IN' THEN
    RETURN OLD;
  END IF;

  SELECT "valueDelta" INTO v_delta FROM "InventoryValueLedger" WHERE "sourceMaterialLedgerId" = OLD."id" FOR UPDATE;
  IF v_delta IS NULL THEN RETURN OLD; END IF;

  SELECT "inventoryValue" INTO v_current_value
  FROM "MaterialInventoryValuation"
  WHERE "tenantId" = OLD."tenantId" AND "plantId" = OLD."plantId" AND "materialId" = OLD."materialId"
  FOR UPDATE;

  SELECT "currentQuantity" INTO v_current_qty
  FROM "MaterialStock"
  WHERE "tenantId" = OLD."tenantId" AND "plantId" = OLD."plantId" AND "materialId" = OLD."materialId";

  v_new_value := ROUND(COALESCE(v_current_value, 0) - v_delta, 4);
  IF v_new_value < -0.02 THEN
    RAISE EXCEPTION 'P2AE10_PURCHASE_REVERSAL_VALUE_CONFLICT';
  END IF;
  IF ABS(v_new_value) < 0.02 OR COALESCE(v_current_qty, 0) = 0 THEN v_new_value := 0; END IF;
  v_new_avg := CASE WHEN COALESCE(v_current_qty, 0) > 0 THEN ROUND(v_new_value / v_current_qty, 4) ELSE 0 END;

  UPDATE "MaterialInventoryValuation"
  SET "inventoryValue" = v_new_value,
      "averageUnitCost" = v_new_avg,
      "costMethod" = CASE WHEN "isTrusted" THEN 'MOVING_AVERAGE' ELSE "costMethod" END,
      "updatedAt" = CURRENT_TIMESTAMP
  WHERE "tenantId" = OLD."tenantId" AND "plantId" = OLD."plantId" AND "materialId" = OLD."materialId";

  DELETE FROM "InventoryValueLedger" WHERE "sourceMaterialLedgerId" = OLD."id";
  RETURN OLD;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS "MaterialStockLedger_reverse_deleted_purchase_valuation" ON "MaterialStockLedger";
CREATE TRIGGER "MaterialStockLedger_reverse_deleted_purchase_valuation"
AFTER DELETE ON "MaterialStockLedger"
FOR EACH ROW EXECUTE FUNCTION brickops_reverse_deleted_purchase_valuation();
