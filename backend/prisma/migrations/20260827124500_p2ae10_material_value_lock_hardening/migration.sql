-- P2A-E10 concurrency hardening.
-- Every quantity movement already mutates the same MaterialStock row first, which gives PostgreSQL
-- row-level ordering. This trigger adds the same advisory valuation lock for every ledger producer
-- (purchase, production, adjustment, material sale and legacy purchase reversal), so valuation
-- movement processing cannot race with another path that uses the valuation pool.

CREATE OR REPLACE FUNCTION public.brickops_lock_material_value_movement()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  v_tenant uuid;
  v_plant uuid;
  v_material uuid;
BEGIN
  IF TG_OP = 'DELETE' THEN
    v_tenant := OLD."tenantId";
    v_plant := OLD."plantId";
    v_material := OLD."materialId";
  ELSE
    v_tenant := NEW."tenantId";
    v_plant := NEW."plantId";
    v_material := NEW."materialId";
  END IF;

  PERFORM pg_advisory_xact_lock(
    hashtextextended('material-value:' || v_tenant::text || ':' || v_plant::text || ':' || v_material::text, 0)
  );

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS "trg_material_stock_ledger_value_lock" ON public."MaterialStockLedger";
CREATE TRIGGER "trg_material_stock_ledger_value_lock"
BEFORE INSERT OR DELETE ON public."MaterialStockLedger"
FOR EACH ROW
EXECUTE FUNCTION public.brickops_lock_material_value_movement();
