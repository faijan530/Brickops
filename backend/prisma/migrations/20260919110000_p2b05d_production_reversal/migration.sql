-- P2B-05D D04/D05 — safe Production reversal state and compensating ledger semantics.
-- Existing Production rows become POSTED. No existing stock/ledger row is rewritten.

DO $$ BEGIN
  CREATE TYPE "ProductionStatus" AS ENUM ('POSTED', 'REVERSED');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

ALTER TYPE "MaterialStockLedgerType"
  ADD VALUE IF NOT EXISTS 'PRODUCTION_REVERSAL_IN';

ALTER TYPE "ProductionLedgerType"
  ADD VALUE IF NOT EXISTS 'PRODUCTION_REVERSAL';

ALTER TABLE "Production"
  ADD COLUMN "status" "ProductionStatus" NOT NULL DEFAULT 'POSTED',
  ADD COLUMN "reversalReason" TEXT,
  ADD COLUMN "reversalIdempotencyKey" TEXT,
  ADD COLUMN "reversedAt" TIMESTAMP(3),
  ADD COLUMN "reversedBy" UUID;

CREATE UNIQUE INDEX "Production_tenantId_reversalIdempotencyKey_key"
  ON "Production"("tenantId", "reversalIdempotencyKey");

CREATE INDEX "Production_tenantId_plantId_status_productionDate_idx"
  ON "Production"("tenantId", "plantId", "status", "productionDate");

ALTER TABLE "Production"
  ADD CONSTRAINT "Production_reversedBy_fkey"
  FOREIGN KEY ("reversedBy") REFERENCES "User"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "ProductionCostSnapshot"
  ADD COLUMN "reversedAt" TIMESTAMP(3),
  ADD COLUMN "reversalReason" TEXT;

-- The generic material valuation trigger intentionally ignores unknown movement
-- types. A dedicated reversal trigger restores the exact historical value that
-- the original PRODUCTION_OUT removed.
CREATE OR REPLACE FUNCTION public.brickops_sync_production_reversal_valuation()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  v_restore_value NUMERIC(18,4);
  v_unit_cost NUMERIC(14,4);
  v_original_method TEXT;
  v_original_trusted BOOLEAN;
  v_current_value NUMERIC(18,4);
  v_current_method TEXT;
  v_current_trusted BOOLEAN;
  v_new_value NUMERIC(18,4);
  v_new_avg NUMERIC(14,4);
  v_new_method TEXT;
  v_new_trusted BOOLEAN;
BEGIN
  IF NEW."ledgerType"::text <> 'PRODUCTION_REVERSAL_IN' THEN
    RETURN NEW;
  END IF;

  SELECT
    ABS("valueDelta"),
    "unitCostSnapshot",
    "costMethod",
    "isTrusted"
  INTO
    v_restore_value,
    v_unit_cost,
    v_original_method,
    v_original_trusted
  FROM "InventoryValueLedger"
  WHERE "tenantId" = NEW."tenantId"
    AND "plantId" = NEW."plantId"
    AND "materialId" = NEW."materialId"
    AND "referenceType" = 'PRODUCTION'
    AND "referenceId" = NEW."referenceId"
    AND "movementType" = 'PRODUCTION_OUT'
  ORDER BY "createdAt" ASC, "id" ASC
  LIMIT 1;

  IF v_restore_value IS NULL THEN
    RAISE EXCEPTION 'PRODUCTION_REVERSAL_VALUE_SOURCE_MISSING production=% material=%',
      NEW."referenceId", NEW."materialId";
  END IF;

  SELECT "inventoryValue", "costMethod", "isTrusted"
  INTO v_current_value, v_current_method, v_current_trusted
  FROM "MaterialInventoryValuation"
  WHERE "tenantId" = NEW."tenantId"
    AND "plantId" = NEW."plantId"
    AND "materialId" = NEW."materialId"
  FOR UPDATE;

  IF NOT FOUND THEN
    v_current_value := 0;
    v_current_method := COALESCE(v_original_method, 'LEGACY_UNKNOWN');
    v_current_trusted := false;
  END IF;

  v_new_value := ROUND(COALESCE(v_current_value, 0) + v_restore_value, 4);
  v_new_avg := CASE
    WHEN NEW."balanceAfter" > 0 THEN ROUND(v_new_value / NEW."balanceAfter", 4)
    ELSE 0
  END;
  v_new_trusted := COALESCE(v_current_trusted, false) AND COALESCE(v_original_trusted, false);
  v_new_method := CASE
    WHEN v_new_trusted THEN 'MOVING_AVERAGE'
    ELSE COALESCE(v_current_method, v_original_method, 'LEGACY_UNKNOWN')
  END;

  INSERT INTO "MaterialInventoryValuation" (
    "id", "tenantId", "plantId", "materialId",
    "averageUnitCost", "inventoryValue", "costMethod", "isTrusted", "updatedAt"
  ) VALUES (
    md5(random()::text || clock_timestamp()::text || NEW."id"::text || 'prod-reversal')::uuid,
    NEW."tenantId", NEW."plantId", NEW."materialId",
    v_new_avg, v_new_value, v_new_method, v_new_trusted, CURRENT_TIMESTAMP
  )
  ON CONFLICT ("tenantId", "plantId", "materialId") DO UPDATE SET
    "averageUnitCost" = EXCLUDED."averageUnitCost",
    "inventoryValue" = EXCLUDED."inventoryValue",
    "costMethod" = EXCLUDED."costMethod",
    "isTrusted" = EXCLUDED."isTrusted",
    "updatedAt" = CURRENT_TIMESTAMP;

  INSERT INTO "InventoryValueLedger" (
    "id", "tenantId", "plantId", "materialId",
    "movementType", "referenceType", "referenceId", "sourceMaterialLedgerId",
    "quantityDelta", "unitCostSnapshot", "valueDelta",
    "balanceQuantityAfter", "balanceValueAfter",
    "costMethod", "isTrusted", "notes", "createdBy"
  ) VALUES (
    md5(random()::text || clock_timestamp()::text || NEW."id"::text || 'prod-reversal-value')::uuid,
    NEW."tenantId", NEW."plantId", NEW."materialId",
    'PRODUCTION_REVERSAL_IN', NEW."referenceType"::text, NEW."referenceId", NEW."id",
    ABS(NEW."quantity"), v_unit_cost, v_restore_value,
    NEW."balanceAfter", v_new_value,
    v_new_method, v_new_trusted, NEW."notes", NEW."createdBy"
  )
  ON CONFLICT ("sourceMaterialLedgerId")
  WHERE "sourceMaterialLedgerId" IS NOT NULL
  DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS "MaterialStockLedger_sync_production_reversal_valuation"
  ON "MaterialStockLedger";

CREATE TRIGGER "MaterialStockLedger_sync_production_reversal_valuation"
AFTER INSERT ON "MaterialStockLedger"
FOR EACH ROW
WHEN (NEW."ledgerType"::text = 'PRODUCTION_REVERSAL_IN')
EXECUTE FUNCTION public.brickops_sync_production_reversal_valuation();
