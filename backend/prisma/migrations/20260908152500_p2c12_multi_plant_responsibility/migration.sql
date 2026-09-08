-- P2C-12: additive multi-plant responsibility and audit plant context.
-- Existing plants/audit rows remain valid because both new columns are nullable.
-- Historical AuditLog rows are intentionally not bulk-backfilled in this migration.

ALTER TABLE "Plant"
ADD COLUMN "responsibleUserId" UUID;

ALTER TABLE "AuditLog"
ADD COLUMN "plantId" UUID;

CREATE INDEX "Plant_tenantId_responsibleUserId_idx"
ON "Plant"("tenantId", "responsibleUserId");

CREATE INDEX "AuditLog_tenantId_plantId_createdAt_idx"
ON "AuditLog"("tenantId", "plantId", "createdAt");

ALTER TABLE "Plant"
ADD CONSTRAINT "Plant_responsibleUserId_fkey"
FOREIGN KEY ("responsibleUserId") REFERENCES "User"("id")
ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "AuditLog"
ADD CONSTRAINT "AuditLog_plantId_fkey"
FOREIGN KEY ("plantId") REFERENCES "Plant"("id")
ON DELETE SET NULL ON UPDATE CASCADE;

-- Keep existing business mutation repositories unchanged. New audit rows are
-- attributed to a plant centrally whenever the entity has deterministic plant scope.
CREATE OR REPLACE FUNCTION "brickops_fill_audit_plant_id"()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  candidate_text TEXT;
BEGIN
  IF NEW."plantId" IS NOT NULL OR NEW."tenantId" IS NULL THEN
    RETURN NEW;
  END IF;

  -- First use an explicitly captured, sanitized plantId when present in audit JSON.
  candidate_text := COALESCE(NEW."newValue" ->> 'plantId', NEW."oldValue" ->> 'plantId');
  IF candidate_text IS NOT NULL
     AND candidate_text ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$' THEN
    SELECT p.id INTO NEW."plantId"
    FROM "Plant" p
    WHERE p.id = candidate_text::uuid
      AND p."tenantId" = NEW."tenantId"
    LIMIT 1;
  END IF;

  IF NEW."plantId" IS NOT NULL OR NEW."entityId" IS NULL THEN
    RETURN NEW;
  END IF;

  CASE NEW."entityType"
    WHEN 'plant' THEN
      SELECT p.id INTO NEW."plantId" FROM "Plant" p
      WHERE p.id = NEW."entityId" AND p."tenantId" = NEW."tenantId" LIMIT 1;
    WHEN 'sale' THEN
      SELECT x."plantId" INTO NEW."plantId" FROM "Sale" x
      WHERE x.id = NEW."entityId" AND x."tenantId" = NEW."tenantId" LIMIT 1;
    WHEN 'production' THEN
      SELECT x."plantId" INTO NEW."plantId" FROM "Production" x
      WHERE x.id = NEW."entityId" AND x."tenantId" = NEW."tenantId" LIMIT 1;
    WHEN 'material_purchase' THEN
      SELECT x."plantId" INTO NEW."plantId" FROM "MaterialPurchase" x
      WHERE x.id = NEW."entityId" AND x."tenantId" = NEW."tenantId" LIMIT 1;
    WHEN 'expense' THEN
      SELECT x."plantId" INTO NEW."plantId" FROM "Expense" x
      WHERE x.id = NEW."entityId" AND x."tenantId" = NEW."tenantId" LIMIT 1;
    WHEN 'material_adjustment' THEN
      SELECT x."plantId" INTO NEW."plantId" FROM "MaterialAdjustment" x
      WHERE x.id = NEW."entityId" AND x."tenantId" = NEW."tenantId" LIMIT 1;
    WHEN 'finished_goods_adjustment' THEN
      SELECT x."plantId" INTO NEW."plantId" FROM "FinishedGoodsAdjustment" x
      WHERE x.id = NEW."entityId" AND x."tenantId" = NEW."tenantId" LIMIT 1;
    WHEN 'damaged_brick' THEN
      SELECT x."plantId" INTO NEW."plantId" FROM "DamagedBrick" x
      WHERE x.id = NEW."entityId" AND x."tenantId" = NEW."tenantId" LIMIT 1;
    WHEN 'labour_work_entry' THEN
      SELECT x."plantId" INTO NEW."plantId" FROM "LabourWorkEntry" x
      WHERE x.id = NEW."entityId" AND x."tenantId" = NEW."tenantId" LIMIT 1;
    WHEN 'labour_payment' THEN
      SELECT x."plantId" INTO NEW."plantId" FROM "LabourPayment" x
      WHERE x.id = NEW."entityId" AND x."tenantId" = NEW."tenantId" LIMIT 1;
    WHEN 'vendor_payment' THEN
      SELECT x."plantId" INTO NEW."plantId" FROM "VendorPayment" x
      WHERE x.id = NEW."entityId" AND x."tenantId" = NEW."tenantId" LIMIT 1;
    WHEN 'cashier_ledger' THEN
      SELECT x."plantId" INTO NEW."plantId" FROM "CashierLedger" x
      WHERE x.id = NEW."entityId" AND x."tenantId" = NEW."tenantId" LIMIT 1;
    WHEN 'customer_payment' THEN
      -- Prefer the cashier's concrete plant. Otherwise attribute only when all
      -- allocations belong to exactly one plant; multi-plant receipts remain tenant-level.
      SELECT c."plantId" INTO NEW."plantId"
      FROM "CustomerPayment" cp
      JOIN "Cashier" c ON c.id = cp."cashierId"
      WHERE cp.id = NEW."entityId" AND cp."tenantId" = NEW."tenantId"
      LIMIT 1;

      IF NEW."plantId" IS NULL THEN
        SELECT CASE WHEN COUNT(DISTINCT s."plantId") = 1 THEN MIN(s."plantId"::text)::uuid ELSE NULL END
        INTO NEW."plantId"
        FROM "CustomerPaymentAllocation" a
        JOIN "Sale" s ON s.id = a."saleId"
        WHERE a."paymentId" = NEW."entityId"
          AND a."tenantId" = NEW."tenantId"
          AND s."tenantId" = NEW."tenantId";
      END IF;
    ELSE
      NULL;
  END CASE;

  RETURN NEW;
END;
$$;

CREATE TRIGGER "AuditLog_fill_plant_id"
BEFORE INSERT OR UPDATE OF "entityType", "entityId", "plantId", "newValue", "oldValue"
ON "AuditLog"
FOR EACH ROW
EXECUTE FUNCTION "brickops_fill_audit_plant_id"();
