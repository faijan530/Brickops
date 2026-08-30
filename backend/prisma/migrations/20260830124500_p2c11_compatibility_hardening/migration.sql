-- P2C-11 compatibility hardening
-- 1) Keep legacy SaasPlan gauge fields and canonical gauge quotas synchronized in both directions.
-- 2) Avoid serializing Sale/Production transactions while periodic hard enforcement is disabled.

-- Canonical quota rows are the source of truth once present. Seed any missing gauge rows first.
INSERT INTO public."SaasPlanQuota" (
  "id", "planId", "quotaCode", "measurementType", "limitValue", "resetPolicy", "enforcementEnabled", "publicVisible", "sortOrder", "createdAt", "updatedAt"
)
SELECT md5(p."id"::text || ':ACTIVE_PLANTS')::uuid, p."id", 'ACTIVE_PLANTS', 'GAUGE', p."maxPlants", 'NONE', true, true, 10, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM public."SaasPlan" p
ON CONFLICT ("planId", "quotaCode") DO NOTHING;

INSERT INTO public."SaasPlanQuota" (
  "id", "planId", "quotaCode", "measurementType", "limitValue", "resetPolicy", "enforcementEnabled", "publicVisible", "sortOrder", "createdAt", "updatedAt"
)
SELECT md5(p."id"::text || ':ACTIVE_USERS')::uuid, p."id", 'ACTIVE_USERS', 'GAUGE', p."maxUsers", 'NONE', true, true, 20, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM public."SaasPlan" p
ON CONFLICT ("planId", "quotaCode") DO NOTHING;

-- Reconcile legacy fields from canonical rows so existing admin screens show the enforced values.
UPDATE public."SaasPlan" p
SET "maxPlants" = q."limitValue"
FROM public."SaasPlanQuota" q
WHERE q."planId" = p."id" AND q."quotaCode" = 'ACTIVE_PLANTS' AND p."maxPlants" IS DISTINCT FROM q."limitValue";

UPDATE public."SaasPlan" p
SET "maxUsers" = q."limitValue"
FROM public."SaasPlanQuota" q
WHERE q."planId" = p."id" AND q."quotaCode" = 'ACTIVE_USERS' AND p."maxUsers" IS DISTINCT FROM q."limitValue";

CREATE OR REPLACE FUNCTION public."brickops_sync_plan_gauge_quotas"()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO public."SaasPlanQuota" (
    "id", "planId", "quotaCode", "measurementType", "limitValue", "resetPolicy", "enforcementEnabled", "publicVisible", "sortOrder", "createdAt", "updatedAt"
  ) VALUES (
    md5(NEW."id"::text || ':ACTIVE_PLANTS')::uuid, NEW."id", 'ACTIVE_PLANTS', 'GAUGE', NEW."maxPlants", 'NONE', true, true, 10, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
  )
  ON CONFLICT ("planId", "quotaCode") DO UPDATE SET
    "measurementType" = 'GAUGE',
    "limitValue" = EXCLUDED."limitValue",
    "resetPolicy" = 'NONE',
    "updatedAt" = CURRENT_TIMESTAMP
  WHERE public."SaasPlanQuota"."limitValue" IS DISTINCT FROM EXCLUDED."limitValue"
     OR public."SaasPlanQuota"."measurementType" IS DISTINCT FROM 'GAUGE'
     OR public."SaasPlanQuota"."resetPolicy" IS DISTINCT FROM 'NONE';

  INSERT INTO public."SaasPlanQuota" (
    "id", "planId", "quotaCode", "measurementType", "limitValue", "resetPolicy", "enforcementEnabled", "publicVisible", "sortOrder", "createdAt", "updatedAt"
  ) VALUES (
    md5(NEW."id"::text || ':ACTIVE_USERS')::uuid, NEW."id", 'ACTIVE_USERS', 'GAUGE', NEW."maxUsers", 'NONE', true, true, 20, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
  )
  ON CONFLICT ("planId", "quotaCode") DO UPDATE SET
    "measurementType" = 'GAUGE',
    "limitValue" = EXCLUDED."limitValue",
    "resetPolicy" = 'NONE',
    "updatedAt" = CURRENT_TIMESTAMP
  WHERE public."SaasPlanQuota"."limitValue" IS DISTINCT FROM EXCLUDED."limitValue"
     OR public."SaasPlanQuota"."measurementType" IS DISTINCT FROM 'GAUGE'
     OR public."SaasPlanQuota"."resetPolicy" IS DISTINCT FROM 'NONE';

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS "p2c11_sync_plan_gauge_quotas" ON public."SaasPlan";
CREATE TRIGGER "p2c11_sync_plan_gauge_quotas"
AFTER INSERT OR UPDATE OF "maxPlants", "maxUsers" ON public."SaasPlan"
FOR EACH ROW EXECUTE FUNCTION public."brickops_sync_plan_gauge_quotas"();

CREATE OR REPLACE FUNCTION public."brickops_sync_gauge_quota_to_plan"()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW."quotaCode" = 'ACTIVE_PLANTS' THEN
    UPDATE public."SaasPlan"
    SET "maxPlants" = NEW."limitValue"
    WHERE "id" = NEW."planId" AND "maxPlants" IS DISTINCT FROM NEW."limitValue";
  ELSIF NEW."quotaCode" = 'ACTIVE_USERS' THEN
    UPDATE public."SaasPlan"
    SET "maxUsers" = NEW."limitValue"
    WHERE "id" = NEW."planId" AND "maxUsers" IS DISTINCT FROM NEW."limitValue";
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS "p2c11_sync_gauge_quota_to_plan" ON public."SaasPlanQuota";
CREATE TRIGGER "p2c11_sync_gauge_quota_to_plan"
AFTER INSERT OR UPDATE OF "quotaCode", "limitValue" ON public."SaasPlanQuota"
FOR EACH ROW
WHEN (NEW."quotaCode" IN ('ACTIVE_PLANTS', 'ACTIVE_USERS'))
EXECUTE FUNCTION public."brickops_sync_gauge_quota_to_plan"();

-- Preserve shadow metering without serializing every Sale/Production transaction.
-- The advisory lock and aggregate usage check are needed only for finite quotas while global hard enforcement is active.
CREATE OR REPLACE FUNCTION public."brickops_consume_period_quota"()
RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
  v_quota_code text := TG_ARGV[0];
  v_source_type text := TG_ARGV[1];
  v_plan_id uuid;
  v_limit integer;
  v_reset_policy text;
  v_quota_enforced boolean;
  v_metering boolean;
  v_global_enforcement boolean;
  v_period_start timestamptz;
  v_period_end timestamptz;
  v_used bigint;
  v_idem text;
  v_occurred_at timestamptz;
  v_hard_check boolean;
BEGIN
  SELECT c."meteringEnabled", c."periodQuotaEnforcementEnabled"
    INTO v_metering, v_global_enforcement
  FROM public."PlanUsageRuntimeConfig" c WHERE c."id" = 'GLOBAL';

  IF COALESCE(v_metering, false) = false THEN
    RETURN NEW;
  END IF;

  SELECT s."planId" INTO v_plan_id
  FROM public."TenantSubscription" s
  WHERE s."tenantId" = NEW."tenantId";

  IF v_plan_id IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT q."limitValue", q."resetPolicy", q."enforcementEnabled"
    INTO v_limit, v_reset_policy, v_quota_enforced
  FROM public."SaasPlanQuota" q
  WHERE q."planId" = v_plan_id
    AND q."quotaCode" = v_quota_code
    AND q."measurementType" = 'PERIOD_COUNT';

  IF NOT FOUND THEN
    RETURN NEW;
  END IF;

  v_occurred_at := COALESCE(NEW."createdAt", CURRENT_TIMESTAMP);
  SELECT p."periodStart", p."periodEnd" INTO v_period_start, v_period_end
  FROM public."brickops_current_quota_period"(v_reset_policy, v_occurred_at) p;

  v_idem := 'source:' || lower(v_source_type) || ':' || NEW."id"::text;
  v_hard_check := COALESCE(v_global_enforcement, false) AND COALESCE(v_quota_enforced, false) AND v_limit IS NOT NULL;

  IF v_hard_check THEN
    -- Serialize only the finite hard-enforcement path. This keeps the final-slot race safe.
    PERFORM pg_advisory_xact_lock(hashtextextended(
      'plan-quota:' || NEW."tenantId"::text || ':' || v_quota_code || ':' || v_period_start::text,
      0
    ));

    -- Re-check idempotency after acquiring the lock so concurrent retries do not become false quota failures.
    IF EXISTS (
      SELECT 1 FROM public."TenantQuotaConsumption" c
      WHERE c."tenantId" = NEW."tenantId"
        AND c."quotaCode" = v_quota_code
        AND c."idempotencyKey" = v_idem
    ) THEN
      RETURN NEW;
    END IF;

    SELECT COALESCE(SUM(c."units"), 0) INTO v_used
    FROM public."TenantQuotaConsumption" c
    WHERE c."tenantId" = NEW."tenantId"
      AND c."quotaCode" = v_quota_code
      AND c."periodStart" = v_period_start;

    IF v_used >= v_limit THEN
      RAISE EXCEPTION USING
        ERRCODE = 'P0001',
        MESSAGE = 'PLAN_QUOTA_EXCEEDED|' || json_build_object(
          'quotaCode', v_quota_code,
          'limit', v_limit,
          'used', v_used,
          'remaining', 0,
          'resetsAt', v_period_end
        )::text;
    END IF;
  ELSE
    -- Shadow/unlimited/non-enforced metering is append-only and protected by the unique idempotency constraint.
    IF EXISTS (
      SELECT 1 FROM public."TenantQuotaConsumption" c
      WHERE c."tenantId" = NEW."tenantId"
        AND c."quotaCode" = v_quota_code
        AND c."idempotencyKey" = v_idem
    ) THEN
      RETURN NEW;
    END IF;
  END IF;

  INSERT INTO public."TenantQuotaConsumption" (
    "id", "tenantId", "quotaCode", "periodStart", "periodEnd", "units", "sourceType", "sourceId", "idempotencyKey", "occurredAt"
  ) VALUES (
    md5(NEW."tenantId"::text || ':' || v_quota_code || ':' || v_idem)::uuid,
    NEW."tenantId", v_quota_code, v_period_start, v_period_end, 1, v_source_type, NEW."id", v_idem, v_occurred_at
  ) ON CONFLICT ("tenantId", "quotaCode", "idempotencyKey") DO NOTHING;

  RETURN NEW;
END;
$$;
