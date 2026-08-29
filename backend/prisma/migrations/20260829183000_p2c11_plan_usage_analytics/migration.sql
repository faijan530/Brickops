-- P2C-11: Plan Entitlements, Usage Metering & Tenant Analytics
-- The new commercial meter is intentionally independent from business-data reset tables.
-- Hard periodic enforcement starts disabled globally and is enabled only after reconciliation/certification.

CREATE TABLE public."SaasPlanQuota" (
  "id" uuid PRIMARY KEY,
  "planId" uuid NOT NULL,
  "quotaCode" varchar(64) NOT NULL,
  "measurementType" varchar(32) NOT NULL,
  "limitValue" integer,
  "resetPolicy" varchar(32) NOT NULL,
  "enforcementEnabled" boolean NOT NULL DEFAULT false,
  "publicVisible" boolean NOT NULL DEFAULT true,
  "sortOrder" integer NOT NULL DEFAULT 0,
  "createdAt" timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "SaasPlanQuota_planId_fkey" FOREIGN KEY ("planId") REFERENCES public."SaasPlan"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "SaasPlanQuota_measurementType_check" CHECK ("measurementType" IN ('GAUGE', 'PERIOD_COUNT')),
  CONSTRAINT "SaasPlanQuota_resetPolicy_check" CHECK ("resetPolicy" IN ('NONE', 'CALENDAR_DAY', 'CALENDAR_MONTH')),
  CONSTRAINT "SaasPlanQuota_limitValue_check" CHECK ("limitValue" IS NULL OR "limitValue" >= 0),
  CONSTRAINT "SaasPlanQuota_measurement_reset_check" CHECK (
    ("measurementType" = 'GAUGE' AND "resetPolicy" = 'NONE') OR
    ("measurementType" = 'PERIOD_COUNT' AND "resetPolicy" IN ('CALENDAR_DAY', 'CALENDAR_MONTH'))
  ),
  CONSTRAINT "SaasPlanQuota_planId_quotaCode_key" UNIQUE ("planId", "quotaCode")
);
CREATE INDEX "SaasPlanQuota_planId_idx" ON public."SaasPlanQuota"("planId");

CREATE TABLE public."TenantQuotaConsumption" (
  "id" uuid PRIMARY KEY,
  "tenantId" uuid NOT NULL,
  "quotaCode" varchar(64) NOT NULL,
  "periodStart" timestamptz NOT NULL,
  "periodEnd" timestamptz NOT NULL,
  "units" integer NOT NULL DEFAULT 1,
  "sourceType" varchar(64) NOT NULL,
  "sourceId" uuid,
  "idempotencyKey" varchar(255) NOT NULL,
  "occurredAt" timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdAt" timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "TenantQuotaConsumption_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES public."Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "TenantQuotaConsumption_units_check" CHECK ("units" > 0),
  CONSTRAINT "TenantQuotaConsumption_period_check" CHECK ("periodEnd" > "periodStart"),
  CONSTRAINT "TenantQuotaConsumption_tenant_quota_idem_key" UNIQUE ("tenantId", "quotaCode", "idempotencyKey")
);
CREATE INDEX "TenantQuotaConsumption_period_idx" ON public."TenantQuotaConsumption"("tenantId", "quotaCode", "periodStart", "occurredAt");
CREATE INDEX "TenantQuotaConsumption_tenant_period_idx" ON public."TenantQuotaConsumption"("tenantId", "periodStart");
CREATE INDEX "TenantQuotaConsumption_source_idx" ON public."TenantQuotaConsumption"("tenantId", "sourceType", "sourceId");

CREATE TABLE public."PlanUsageRuntimeConfig" (
  "id" varchar(32) PRIMARY KEY,
  "meteringEnabled" boolean NOT NULL DEFAULT true,
  "periodQuotaEnforcementEnabled" boolean NOT NULL DEFAULT false,
  "analyticsEnabled" boolean NOT NULL DEFAULT true,
  "tenantUsagePageEnabled" boolean NOT NULL DEFAULT true,
  "updatedAt" timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP
);
INSERT INTO public."PlanUsageRuntimeConfig" (
  "id", "meteringEnabled", "periodQuotaEnforcementEnabled", "analyticsEnabled", "tenantUsagePageEnabled"
) VALUES ('GLOBAL', true, false, true, true);

CREATE TABLE public."ProductUsageEvent" (
  "id" uuid PRIMARY KEY,
  "tenantId" uuid NOT NULL,
  "userId" uuid,
  "plantId" uuid,
  "eventCode" varchar(80) NOT NULL,
  "moduleCode" varchar(80) NOT NULL,
  "surface" varchar(16) NOT NULL DEFAULT 'SYSTEM',
  "occurredAt" timestamptz NOT NULL,
  "dedupeKey" varchar(255),
  "metadata" jsonb,
  "createdAt" timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ProductUsageEvent_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES public."Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "ProductUsageEvent_userId_fkey" FOREIGN KEY ("userId") REFERENCES public."User"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "ProductUsageEvent_plantId_fkey" FOREIGN KEY ("plantId") REFERENCES public."Plant"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "ProductUsageEvent_surface_check" CHECK ("surface" IN ('WEB', 'ANDROID', 'SYSTEM')),
  CONSTRAINT "ProductUsageEvent_tenant_dedupe_key" UNIQUE ("tenantId", "dedupeKey")
);
CREATE INDEX "ProductUsageEvent_tenant_time_idx" ON public."ProductUsageEvent"("tenantId", "occurredAt");
CREATE INDEX "ProductUsageEvent_tenant_event_time_idx" ON public."ProductUsageEvent"("tenantId", "eventCode", "occurredAt");
CREATE INDEX "ProductUsageEvent_tenant_user_time_idx" ON public."ProductUsageEvent"("tenantId", "userId", "occurredAt");

CREATE TABLE public."TenantUsageDaily" (
  "id" uuid PRIMARY KEY,
  "tenantId" uuid NOT NULL,
  "businessDate" date NOT NULL,
  "activeUsers" integer NOT NULL DEFAULT 0,
  "meaningfulActiveUsers" integer NOT NULL DEFAULT 0,
  "loginCount" integer NOT NULL DEFAULT 0,
  "meaningfulActionCount" integer NOT NULL DEFAULT 0,
  "purchaseCount" integer NOT NULL DEFAULT 0,
  "productionCount" integer NOT NULL DEFAULT 0,
  "saleCount" integer NOT NULL DEFAULT 0,
  "materialSaleCount" integer NOT NULL DEFAULT 0,
  "customerPaymentCount" integer NOT NULL DEFAULT 0,
  "vendorPaymentCount" integer NOT NULL DEFAULT 0,
  "labourWorkCount" integer NOT NULL DEFAULT 0,
  "labourPaymentCount" integer NOT NULL DEFAULT 0,
  "expenseCount" integer NOT NULL DEFAULT 0,
  "reportViewCount" integer NOT NULL DEFAULT 0,
  "exportCount" integer NOT NULL DEFAULT 0,
  "webActivityCount" integer NOT NULL DEFAULT 0,
  "androidActivityCount" integer NOT NULL DEFAULT 0,
  "moduleCounts" jsonb NOT NULL DEFAULT '{}'::jsonb,
  "firstActivityAt" timestamptz,
  "lastActivityAt" timestamptz,
  "lastMeaningfulActivityAt" timestamptz,
  "generatedAt" timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "TenantUsageDaily_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES public."Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "TenantUsageDaily_tenant_date_key" UNIQUE ("tenantId", "businessDate")
);
CREATE INDEX "TenantUsageDaily_date_idx" ON public."TenantUsageDaily"("businessDate");
CREATE INDEX "TenantUsageDaily_tenant_date_idx" ON public."TenantUsageDaily"("tenantId", "businessDate");

CREATE TABLE public."TenantUserUsageDaily" (
  "id" uuid PRIMARY KEY,
  "tenantId" uuid NOT NULL,
  "userId" uuid NOT NULL,
  "businessDate" date NOT NULL,
  "loginCount" integer NOT NULL DEFAULT 0,
  "meaningfulActionCount" integer NOT NULL DEFAULT 0,
  "moduleCounts" jsonb NOT NULL DEFAULT '{}'::jsonb,
  "webActivityCount" integer NOT NULL DEFAULT 0,
  "androidActivityCount" integer NOT NULL DEFAULT 0,
  "firstActivityAt" timestamptz,
  "lastActivityAt" timestamptz,
  "lastMeaningfulActivityAt" timestamptz,
  "generatedAt" timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "TenantUserUsageDaily_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES public."Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "TenantUserUsageDaily_userId_fkey" FOREIGN KEY ("userId") REFERENCES public."User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "TenantUserUsageDaily_tenant_user_date_key" UNIQUE ("tenantId", "userId", "businessDate")
);
CREATE INDEX "TenantUserUsageDaily_tenant_date_idx" ON public."TenantUserUsageDaily"("tenantId", "businessDate");

CREATE TABLE public."TenantUsageStatus" (
  "tenantId" uuid PRIMARY KEY,
  "usageStatus" varchar(20) NOT NULL DEFAULT 'NEW',
  "lastActivityAt" timestamptz,
  "lastMeaningfulActivityAt" timestamptz,
  "activeDays30" integer NOT NULL DEFAULT 0,
  "activeUsers30" integer NOT NULL DEFAULT 0,
  "meaningfulActions30" integer NOT NULL DEFAULT 0,
  "modulesUsed30" integer NOT NULL DEFAULT 0,
  "trendPercent" numeric(8,2),
  "reasonCodes" jsonb NOT NULL DEFAULT '[]'::jsonb,
  "evaluatedAt" timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "TenantUsageStatus_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES public."Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "TenantUsageStatus_status_check" CHECK ("usageStatus" IN ('NEW', 'ACTIVE', 'DECLINING', 'INACTIVE'))
);
CREATE INDEX "TenantUsageStatus_status_idx" ON public."TenantUsageStatus"("usageStatus", "lastMeaningfulActivityAt");

-- Existing real gauge limits become canonical quota rows. Null means Unlimited.
INSERT INTO public."SaasPlanQuota" (
  "id", "planId", "quotaCode", "measurementType", "limitValue", "resetPolicy", "enforcementEnabled", "publicVisible", "sortOrder"
)
SELECT md5(p."id"::text || ':ACTIVE_PLANTS')::uuid, p."id", 'ACTIVE_PLANTS', 'GAUGE', p."maxPlants", 'NONE', true, true, 10
FROM public."SaasPlan" p
ON CONFLICT ("planId", "quotaCode") DO NOTHING;

INSERT INTO public."SaasPlanQuota" (
  "id", "planId", "quotaCode", "measurementType", "limitValue", "resetPolicy", "enforcementEnabled", "publicVisible", "sortOrder"
)
SELECT md5(p."id"::text || ':ACTIVE_USERS')::uuid, p."id", 'ACTIVE_USERS', 'GAUGE', p."maxUsers", 'NONE', true, true, 20
FROM public."SaasPlan" p
ON CONFLICT ("planId", "quotaCode") DO NOTHING;

-- Convert existing exact numerical public claims into canonical periodic quotas.
-- Hard enforcement stays globally OFF until reconciliation is certified.
INSERT INTO public."SaasPlanQuota" (
  "id", "planId", "quotaCode", "measurementType", "limitValue", "resetPolicy", "enforcementEnabled", "publicVisible", "sortOrder"
)
SELECT DISTINCT ON (f."planId")
  md5(f."planId"::text || ':SALES_ENTRIES')::uuid,
  f."planId",
  'SALES_ENTRIES',
  'PERIOD_COUNT',
  ((regexp_match(f."label", '([0-9]+)[[:space:]]+Sales[[:space:]]+Entries/month', 'i'))[1])::integer,
  'CALENDAR_MONTH',
  true,
  true,
  30
FROM billing."SaasPlanPublicFeature" f
WHERE f."label" ~* '^[[:space:]]*[0-9]+[[:space:]]+Sales[[:space:]]+Entries/month[[:space:]]*$'
ORDER BY f."planId", f."sortOrder" ASC
ON CONFLICT ("planId", "quotaCode") DO NOTHING;

INSERT INTO public."SaasPlanQuota" (
  "id", "planId", "quotaCode", "measurementType", "limitValue", "resetPolicy", "enforcementEnabled", "publicVisible", "sortOrder"
)
SELECT DISTINCT ON (f."planId")
  md5(f."planId"::text || ':PRODUCTION_ENTRIES')::uuid,
  f."planId",
  'PRODUCTION_ENTRIES',
  'PERIOD_COUNT',
  ((regexp_match(f."label", '([0-9]+)[[:space:]]+Production[[:space:]]+Entries/month', 'i'))[1])::integer,
  'CALENDAR_MONTH',
  true,
  true,
  40
FROM billing."SaasPlanPublicFeature" f
WHERE f."label" ~* '^[[:space:]]*[0-9]+[[:space:]]+Production[[:space:]]+Entries/month[[:space:]]*$'
ORDER BY f."planId", f."sortOrder" ASC
ON CONFLICT ("planId", "quotaCode") DO NOTHING;

CREATE OR REPLACE FUNCTION public."brickops_current_quota_period"(p_reset_policy text, p_at timestamptz)
RETURNS TABLE("periodStart" timestamptz, "periodEnd" timestamptz)
LANGUAGE plpgsql IMMUTABLE AS $$
BEGIN
  IF p_reset_policy = 'CALENDAR_DAY' THEN
    RETURN QUERY SELECT
      (date_trunc('day', p_at AT TIME ZONE 'Asia/Kolkata') AT TIME ZONE 'Asia/Kolkata'),
      ((date_trunc('day', p_at AT TIME ZONE 'Asia/Kolkata') + interval '1 day') AT TIME ZONE 'Asia/Kolkata');
  ELSIF p_reset_policy = 'CALENDAR_MONTH' THEN
    RETURN QUERY SELECT
      (date_trunc('month', p_at AT TIME ZONE 'Asia/Kolkata') AT TIME ZONE 'Asia/Kolkata'),
      ((date_trunc('month', p_at AT TIME ZONE 'Asia/Kolkata') + interval '1 month') AT TIME ZONE 'Asia/Kolkata');
  ELSE
    RAISE EXCEPTION 'Unsupported periodic quota reset policy: %', p_reset_policy;
  END IF;
END;
$$;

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

  PERFORM pg_advisory_xact_lock(hashtextextended(
    'plan-quota:' || NEW."tenantId"::text || ':' || v_quota_code || ':' || v_period_start::text,
    0
  ));

  v_idem := 'source:' || lower(v_source_type) || ':' || NEW."id"::text;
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

  IF COALESCE(v_global_enforcement, false)
     AND COALESCE(v_quota_enforced, false)
     AND v_limit IS NOT NULL
     AND v_used >= v_limit THEN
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

  INSERT INTO public."TenantQuotaConsumption" (
    "id", "tenantId", "quotaCode", "periodStart", "periodEnd", "units", "sourceType", "sourceId", "idempotencyKey", "occurredAt"
  ) VALUES (
    md5(NEW."tenantId"::text || ':' || v_quota_code || ':' || v_idem)::uuid,
    NEW."tenantId", v_quota_code, v_period_start, v_period_end, 1, v_source_type, NEW."id", v_idem, v_occurred_at
  ) ON CONFLICT ("tenantId", "quotaCode", "idempotencyKey") DO NOTHING;

  RETURN NEW;
END;
$$;

CREATE TRIGGER "p2c11_sale_quota_meter"
BEFORE INSERT ON public."Sale"
FOR EACH ROW EXECUTE FUNCTION public."brickops_consume_period_quota"('SALES_ENTRIES', 'SALE');

CREATE TRIGGER "p2c11_production_quota_meter"
BEFORE INSERT ON public."Production"
FOR EACH ROW EXECUTE FUNCTION public."brickops_consume_period_quota"('PRODUCTION_ENTRIES', 'PRODUCTION');

-- Backfill current calendar-month successful creation usage. Cancelled records remain counted by design.
WITH period AS (
  SELECT p."periodStart", p."periodEnd"
  FROM public."brickops_current_quota_period"('CALENDAR_MONTH', CURRENT_TIMESTAMP) p
)
INSERT INTO public."TenantQuotaConsumption" (
  "id", "tenantId", "quotaCode", "periodStart", "periodEnd", "units", "sourceType", "sourceId", "idempotencyKey", "occurredAt"
)
SELECT
  md5(s."tenantId"::text || ':SALES_ENTRIES:backfill:sale:' || s."id"::text)::uuid,
  s."tenantId", 'SALES_ENTRIES', p."periodStart", p."periodEnd", 1,
  CASE WHEN EXISTS (SELECT 1 FROM public."SaleMaterialItem" mi WHERE mi."saleId" = s."id") THEN 'MATERIAL_SALE' ELSE 'SALE' END,
  s."id", 'backfill:sale:' || s."id"::text, s."createdAt"
FROM public."Sale" s CROSS JOIN period p
JOIN public."TenantSubscription" ts ON ts."tenantId" = s."tenantId"
JOIN public."SaasPlanQuota" q ON q."planId" = ts."planId" AND q."quotaCode" = 'SALES_ENTRIES'
WHERE s."createdAt" >= p."periodStart" AND s."createdAt" < p."periodEnd"
ON CONFLICT ("tenantId", "quotaCode", "idempotencyKey") DO NOTHING;

WITH period AS (
  SELECT p."periodStart", p."periodEnd"
  FROM public."brickops_current_quota_period"('CALENDAR_MONTH', CURRENT_TIMESTAMP) p
)
INSERT INTO public."TenantQuotaConsumption" (
  "id", "tenantId", "quotaCode", "periodStart", "periodEnd", "units", "sourceType", "sourceId", "idempotencyKey", "occurredAt"
)
SELECT
  md5(pr."tenantId"::text || ':PRODUCTION_ENTRIES:backfill:production:' || pr."id"::text)::uuid,
  pr."tenantId", 'PRODUCTION_ENTRIES', p."periodStart", p."periodEnd", 1, 'PRODUCTION', pr."id",
  'backfill:production:' || pr."id"::text, pr."createdAt"
FROM public."Production" pr CROSS JOIN period p
JOIN public."TenantSubscription" ts ON ts."tenantId" = pr."tenantId"
JOIN public."SaasPlanQuota" q ON q."planId" = ts."planId" AND q."quotaCode" = 'PRODUCTION_ENTRIES'
WHERE pr."createdAt" >= p."periodStart" AND pr."createdAt" < p."periodEnd"
ON CONFLICT ("tenantId", "quotaCode", "idempotencyKey") DO NOTHING;

CREATE OR REPLACE FUNCTION public."brickops_usage_module_for_action"(p_action text)
RETURNS text LANGUAGE sql IMMUTABLE AS $$
  SELECT CASE p_action
    WHEN 'PURCHASE_CREATED' THEN 'PURCHASE'
    WHEN 'MATERIAL_PURCHASE_CREATED' THEN 'PURCHASE'
    WHEN 'PRODUCTION_CREATED' THEN 'PRODUCTION'
    WHEN 'SALE_CREATED' THEN 'SALES'
    WHEN 'MATERIAL_SALE_CREATED' THEN 'SALES'
    WHEN 'CUSTOMER_PAYMENT_RECEIVED' THEN 'CUSTOMER_PAYMENTS'
    WHEN 'VENDOR_PAYMENT_CREATED' THEN 'VENDOR_PAYMENTS'
    WHEN 'LABOUR_WORK_CREATED' THEN 'LABOUR'
    WHEN 'LABOUR_PAYMENT_CREATED' THEN 'LABOUR'
    WHEN 'EXPENSE_CREATED' THEN 'EXPENSES'
    WHEN 'MATERIAL_ADJUSTMENT_CREATED' THEN 'INVENTORY'
    ELSE 'OTHER'
  END;
$$;

CREATE OR REPLACE FUNCTION public."brickops_capture_meaningful_audit_usage"()
RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  v_module text;
  v_date date;
BEGIN
  IF NEW."tenantId" IS NULL OR NEW."action" NOT IN (
    'PURCHASE_CREATED', 'MATERIAL_PURCHASE_CREATED', 'PRODUCTION_CREATED', 'SALE_CREATED', 'MATERIAL_SALE_CREATED',
    'CUSTOMER_PAYMENT_RECEIVED', 'VENDOR_PAYMENT_CREATED', 'LABOUR_WORK_CREATED', 'LABOUR_PAYMENT_CREATED',
    'EXPENSE_CREATED', 'MATERIAL_ADJUSTMENT_CREATED'
  ) THEN
    RETURN NEW;
  END IF;

  IF NOT COALESCE((SELECT "analyticsEnabled" FROM public."PlanUsageRuntimeConfig" WHERE "id" = 'GLOBAL'), false) THEN
    RETURN NEW;
  END IF;

  v_module := public."brickops_usage_module_for_action"(NEW."action");
  v_date := (NEW."createdAt" AT TIME ZONE 'Asia/Kolkata')::date;

  INSERT INTO public."ProductUsageEvent" (
    "id", "tenantId", "userId", "eventCode", "moduleCode", "surface", "occurredAt", "dedupeKey", "metadata"
  ) VALUES (
    md5(NEW."tenantId"::text || ':audit:' || NEW."id"::text)::uuid,
    NEW."tenantId", NEW."userId", NEW."action", v_module, 'SYSTEM', NEW."createdAt", 'audit:' || NEW."id"::text,
    jsonb_build_object('entityType', NEW."entityType")
  ) ON CONFLICT ("tenantId", "dedupeKey") DO NOTHING;

  INSERT INTO public."TenantUsageDaily" (
    "id", "tenantId", "businessDate", "activeUsers", "meaningfulActiveUsers", "meaningfulActionCount",
    "purchaseCount", "productionCount", "saleCount", "materialSaleCount", "customerPaymentCount", "vendorPaymentCount",
    "labourWorkCount", "labourPaymentCount", "expenseCount", "moduleCounts", "firstActivityAt", "lastActivityAt", "lastMeaningfulActivityAt"
  ) VALUES (
    md5(NEW."tenantId"::text || ':usage-day:' || v_date::text)::uuid,
    NEW."tenantId", v_date, CASE WHEN NEW."userId" IS NULL THEN 0 ELSE 1 END, CASE WHEN NEW."userId" IS NULL THEN 0 ELSE 1 END, 1,
    CASE WHEN NEW."action" IN ('PURCHASE_CREATED','MATERIAL_PURCHASE_CREATED') THEN 1 ELSE 0 END,
    CASE WHEN NEW."action" = 'PRODUCTION_CREATED' THEN 1 ELSE 0 END,
    CASE WHEN NEW."action" = 'SALE_CREATED' THEN 1 ELSE 0 END,
    CASE WHEN NEW."action" = 'MATERIAL_SALE_CREATED' THEN 1 ELSE 0 END,
    CASE WHEN NEW."action" = 'CUSTOMER_PAYMENT_RECEIVED' THEN 1 ELSE 0 END,
    CASE WHEN NEW."action" = 'VENDOR_PAYMENT_CREATED' THEN 1 ELSE 0 END,
    CASE WHEN NEW."action" = 'LABOUR_WORK_CREATED' THEN 1 ELSE 0 END,
    CASE WHEN NEW."action" = 'LABOUR_PAYMENT_CREATED' THEN 1 ELSE 0 END,
    CASE WHEN NEW."action" = 'EXPENSE_CREATED' THEN 1 ELSE 0 END,
    jsonb_build_object(v_module, 1), NEW."createdAt", NEW."createdAt", NEW."createdAt"
  ) ON CONFLICT ("tenantId", "businessDate") DO UPDATE SET
    "meaningfulActionCount" = public."TenantUsageDaily"."meaningfulActionCount" + 1,
    "purchaseCount" = public."TenantUsageDaily"."purchaseCount" + EXCLUDED."purchaseCount",
    "productionCount" = public."TenantUsageDaily"."productionCount" + EXCLUDED."productionCount",
    "saleCount" = public."TenantUsageDaily"."saleCount" + EXCLUDED."saleCount",
    "materialSaleCount" = public."TenantUsageDaily"."materialSaleCount" + EXCLUDED."materialSaleCount",
    "customerPaymentCount" = public."TenantUsageDaily"."customerPaymentCount" + EXCLUDED."customerPaymentCount",
    "vendorPaymentCount" = public."TenantUsageDaily"."vendorPaymentCount" + EXCLUDED."vendorPaymentCount",
    "labourWorkCount" = public."TenantUsageDaily"."labourWorkCount" + EXCLUDED."labourWorkCount",
    "labourPaymentCount" = public."TenantUsageDaily"."labourPaymentCount" + EXCLUDED."labourPaymentCount",
    "expenseCount" = public."TenantUsageDaily"."expenseCount" + EXCLUDED."expenseCount",
    "moduleCounts" = jsonb_set(
      public."TenantUsageDaily"."moduleCounts", ARRAY[v_module],
      to_jsonb(COALESCE((public."TenantUsageDaily"."moduleCounts" ->> v_module)::int, 0) + 1), true
    ),
    "firstActivityAt" = LEAST(public."TenantUsageDaily"."firstActivityAt", EXCLUDED."firstActivityAt"),
    "lastActivityAt" = GREATEST(public."TenantUsageDaily"."lastActivityAt", EXCLUDED."lastActivityAt"),
    "lastMeaningfulActivityAt" = GREATEST(public."TenantUsageDaily"."lastMeaningfulActivityAt", EXCLUDED."lastMeaningfulActivityAt"),
    "updatedAt" = CURRENT_TIMESTAMP;

  IF NEW."userId" IS NOT NULL THEN
    INSERT INTO public."TenantUserUsageDaily" (
      "id", "tenantId", "userId", "businessDate", "meaningfulActionCount", "moduleCounts", "firstActivityAt", "lastActivityAt", "lastMeaningfulActivityAt"
    ) VALUES (
      md5(NEW."tenantId"::text || ':' || NEW."userId"::text || ':usage-day:' || v_date::text)::uuid,
      NEW."tenantId", NEW."userId", v_date, 1, jsonb_build_object(v_module, 1), NEW."createdAt", NEW."createdAt", NEW."createdAt"
    ) ON CONFLICT ("tenantId", "userId", "businessDate") DO UPDATE SET
      "meaningfulActionCount" = public."TenantUserUsageDaily"."meaningfulActionCount" + 1,
      "moduleCounts" = jsonb_set(
        public."TenantUserUsageDaily"."moduleCounts", ARRAY[v_module],
        to_jsonb(COALESCE((public."TenantUserUsageDaily"."moduleCounts" ->> v_module)::int, 0) + 1), true
      ),
      "firstActivityAt" = LEAST(public."TenantUserUsageDaily"."firstActivityAt", EXCLUDED."firstActivityAt"),
      "lastActivityAt" = GREATEST(public."TenantUserUsageDaily"."lastActivityAt", EXCLUDED."lastActivityAt"),
      "lastMeaningfulActivityAt" = GREATEST(public."TenantUserUsageDaily"."lastMeaningfulActivityAt", EXCLUDED."lastMeaningfulActivityAt"),
      "updatedAt" = CURRENT_TIMESTAMP;
  END IF;

  -- Recalculate distinct active users for the date cheaply from user rollups.
  UPDATE public."TenantUsageDaily" d SET
    "activeUsers" = (SELECT COUNT(*) FROM public."TenantUserUsageDaily" u WHERE u."tenantId" = NEW."tenantId" AND u."businessDate" = v_date),
    "meaningfulActiveUsers" = (SELECT COUNT(*) FROM public."TenantUserUsageDaily" u WHERE u."tenantId" = NEW."tenantId" AND u."businessDate" = v_date AND u."meaningfulActionCount" > 0),
    "updatedAt" = CURRENT_TIMESTAMP
  WHERE d."tenantId" = NEW."tenantId" AND d."businessDate" = v_date;

  RETURN NEW;
END;
$$;

CREATE TRIGGER "p2c11_meaningful_audit_usage"
AFTER INSERT ON public."AuditLog"
FOR EACH ROW EXECUTE FUNCTION public."brickops_capture_meaningful_audit_usage"();

-- Backfill privacy-safe current-month meaningful activity from existing audit rows.
INSERT INTO public."ProductUsageEvent" (
  "id", "tenantId", "userId", "eventCode", "moduleCode", "surface", "occurredAt", "dedupeKey", "metadata"
)
SELECT
  md5(a."tenantId"::text || ':audit:' || a."id"::text)::uuid,
  a."tenantId", a."userId", a."action", public."brickops_usage_module_for_action"(a."action"), 'SYSTEM', a."createdAt",
  'audit:' || a."id"::text, jsonb_build_object('entityType', a."entityType")
FROM public."AuditLog" a
WHERE a."tenantId" IS NOT NULL
  AND a."createdAt" >= (date_trunc('month', CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Kolkata') AT TIME ZONE 'Asia/Kolkata')
  AND a."action" IN (
    'PURCHASE_CREATED', 'MATERIAL_PURCHASE_CREATED', 'PRODUCTION_CREATED', 'SALE_CREATED', 'MATERIAL_SALE_CREATED',
    'CUSTOMER_PAYMENT_RECEIVED', 'VENDOR_PAYMENT_CREATED', 'LABOUR_WORK_CREATED', 'LABOUR_PAYMENT_CREATED',
    'EXPENSE_CREATED', 'MATERIAL_ADJUSTMENT_CREATED'
  )
ON CONFLICT ("tenantId", "dedupeKey") DO NOTHING;

-- Rebuild current-month daily aggregates from the privacy-safe event rows.
INSERT INTO public."TenantUsageDaily" (
  "id", "tenantId", "businessDate", "activeUsers", "meaningfulActiveUsers", "meaningfulActionCount", "purchaseCount",
  "productionCount", "saleCount", "materialSaleCount", "customerPaymentCount", "vendorPaymentCount", "labourWorkCount",
  "labourPaymentCount", "expenseCount", "moduleCounts", "firstActivityAt", "lastActivityAt", "lastMeaningfulActivityAt", "generatedAt", "updatedAt"
)
SELECT
  md5(e."tenantId"::text || ':usage-day:' || ((e."occurredAt" AT TIME ZONE 'Asia/Kolkata')::date)::text)::uuid,
  e."tenantId", (e."occurredAt" AT TIME ZONE 'Asia/Kolkata')::date,
  COUNT(DISTINCT e."userId")::int, COUNT(DISTINCT e."userId")::int, COUNT(*)::int,
  COUNT(*) FILTER (WHERE e."eventCode" IN ('PURCHASE_CREATED','MATERIAL_PURCHASE_CREATED'))::int,
  COUNT(*) FILTER (WHERE e."eventCode" = 'PRODUCTION_CREATED')::int,
  COUNT(*) FILTER (WHERE e."eventCode" = 'SALE_CREATED')::int,
  COUNT(*) FILTER (WHERE e."eventCode" = 'MATERIAL_SALE_CREATED')::int,
  COUNT(*) FILTER (WHERE e."eventCode" = 'CUSTOMER_PAYMENT_RECEIVED')::int,
  COUNT(*) FILTER (WHERE e."eventCode" = 'VENDOR_PAYMENT_CREATED')::int,
  COUNT(*) FILTER (WHERE e."eventCode" = 'LABOUR_WORK_CREATED')::int,
  COUNT(*) FILTER (WHERE e."eventCode" = 'LABOUR_PAYMENT_CREATED')::int,
  COUNT(*) FILTER (WHERE e."eventCode" = 'EXPENSE_CREATED')::int,
  jsonb_object_agg(e."moduleCode", module_count) FILTER (WHERE e."moduleCode" IS NOT NULL),
  MIN(e."occurredAt"), MAX(e."occurredAt"), MAX(e."occurredAt"), CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM (
  SELECT e.*, COUNT(*) OVER (PARTITION BY e."tenantId", (e."occurredAt" AT TIME ZONE 'Asia/Kolkata')::date, e."moduleCode") AS module_count
  FROM public."ProductUsageEvent" e
  WHERE e."occurredAt" >= (date_trunc('month', CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Kolkata') AT TIME ZONE 'Asia/Kolkata')
    AND e."eventCode" IN (
      'PURCHASE_CREATED', 'MATERIAL_PURCHASE_CREATED', 'PRODUCTION_CREATED', 'SALE_CREATED', 'MATERIAL_SALE_CREATED',
      'CUSTOMER_PAYMENT_RECEIVED', 'VENDOR_PAYMENT_CREATED', 'LABOUR_WORK_CREATED', 'LABOUR_PAYMENT_CREATED',
      'EXPENSE_CREATED', 'MATERIAL_ADJUSTMENT_CREATED'
    )
) e
GROUP BY e."tenantId", (e."occurredAt" AT TIME ZONE 'Asia/Kolkata')::date
ON CONFLICT ("tenantId", "businessDate") DO NOTHING;
