-- P2C-11 verification fixes: align analytics with real AuditLog actions and persist tenant usage status.

CREATE OR REPLACE FUNCTION public."brickops_usage_module_for_action"(p_action text)
RETURNS text LANGUAGE sql IMMUTABLE AS $$
  SELECT CASE p_action
    WHEN 'PURCHASE_CREATED' THEN 'PURCHASE'
    WHEN 'MATERIAL_PURCHASE_CREATED' THEN 'PURCHASE'
    WHEN 'PRODUCTION_CREATED' THEN 'PRODUCTION'
    WHEN 'SALE_CREATED' THEN 'SALES'
    WHEN 'MATERIAL_SALE_CREATED' THEN 'SALES'
    WHEN 'CUSTOMER_PAYMENT_RECEIVED' THEN 'CUSTOMER_PAYMENTS'
    WHEN 'CUSTOMER_PAYMENT_CREATED' THEN 'CUSTOMER_PAYMENTS'
    WHEN 'VENDOR_PAYMENT_CREATED' THEN 'VENDOR_PAYMENTS'
    WHEN 'LABOUR_WORK_CREATED' THEN 'LABOUR'
    WHEN 'LABOUR_WORK_ENTRY_CREATED' THEN 'LABOUR'
    WHEN 'LABOUR_BULK_WORK_ENTRY_CREATED' THEN 'LABOUR'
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
    'CUSTOMER_PAYMENT_RECEIVED', 'CUSTOMER_PAYMENT_CREATED', 'VENDOR_PAYMENT_CREATED',
    'LABOUR_WORK_CREATED', 'LABOUR_WORK_ENTRY_CREATED', 'LABOUR_BULK_WORK_ENTRY_CREATED', 'LABOUR_PAYMENT_CREATED',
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
    CASE WHEN NEW."action" IN ('CUSTOMER_PAYMENT_RECEIVED','CUSTOMER_PAYMENT_CREATED') THEN 1 ELSE 0 END,
    CASE WHEN NEW."action" = 'VENDOR_PAYMENT_CREATED' THEN 1 ELSE 0 END,
    CASE WHEN NEW."action" IN ('LABOUR_WORK_CREATED','LABOUR_WORK_ENTRY_CREATED','LABOUR_BULK_WORK_ENTRY_CREATED') THEN 1 ELSE 0 END,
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
    "moduleCounts" = jsonb_set(public."TenantUsageDaily"."moduleCounts", ARRAY[v_module], to_jsonb(COALESCE((public."TenantUsageDaily"."moduleCounts" ->> v_module)::int, 0) + 1), true),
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
      "moduleCounts" = jsonb_set(public."TenantUserUsageDaily"."moduleCounts", ARRAY[v_module], to_jsonb(COALESCE((public."TenantUserUsageDaily"."moduleCounts" ->> v_module)::int, 0) + 1), true),
      "firstActivityAt" = LEAST(public."TenantUserUsageDaily"."firstActivityAt", EXCLUDED."firstActivityAt"),
      "lastActivityAt" = GREATEST(public."TenantUserUsageDaily"."lastActivityAt", EXCLUDED."lastActivityAt"),
      "lastMeaningfulActivityAt" = GREATEST(public."TenantUserUsageDaily"."lastMeaningfulActivityAt", EXCLUDED."lastMeaningfulActivityAt"),
      "updatedAt" = CURRENT_TIMESTAMP;
  END IF;

  UPDATE public."TenantUsageDaily" d SET
    "activeUsers" = (SELECT COUNT(*) FROM public."TenantUserUsageDaily" u WHERE u."tenantId" = NEW."tenantId" AND u."businessDate" = v_date),
    "meaningfulActiveUsers" = (SELECT COUNT(*) FROM public."TenantUserUsageDaily" u WHERE u."tenantId" = NEW."tenantId" AND u."businessDate" = v_date AND u."meaningfulActionCount" > 0),
    "updatedAt" = CURRENT_TIMESTAMP
  WHERE d."tenantId" = NEW."tenantId" AND d."businessDate" = v_date;

  RETURN NEW;
END;
$$;

-- Backfill audit actions missed by the original action taxonomy. Dedupe keys make this restart-safe.
INSERT INTO public."ProductUsageEvent" (
  "id", "tenantId", "userId", "eventCode", "moduleCode", "surface", "occurredAt", "dedupeKey", "metadata"
)
SELECT md5(a."tenantId"::text || ':audit:' || a."id"::text)::uuid,
       a."tenantId", a."userId", a."action", public."brickops_usage_module_for_action"(a."action"), 'SYSTEM', a."createdAt",
       'audit:' || a."id"::text, jsonb_build_object('entityType', a."entityType")
FROM public."AuditLog" a
WHERE a."tenantId" IS NOT NULL
  AND a."createdAt" >= (date_trunc('month', CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Kolkata') AT TIME ZONE 'Asia/Kolkata')
  AND a."action" IN ('CUSTOMER_PAYMENT_CREATED','LABOUR_WORK_ENTRY_CREATED','LABOUR_BULK_WORK_ENTRY_CREATED')
ON CONFLICT ("tenantId", "dedupeKey") DO NOTHING;

-- Rebuild current-month derived user/day aggregates from the privacy-safe event ledger.
DELETE FROM public."TenantUserUsageDaily"
WHERE "businessDate" >= date_trunc('month', CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Kolkata')::date;

WITH per_module AS (
  SELECT e."tenantId", e."userId", (e."occurredAt" AT TIME ZONE 'Asia/Kolkata')::date AS day, e."moduleCode", COUNT(*)::int AS cnt
  FROM public."ProductUsageEvent" e
  WHERE e."userId" IS NOT NULL
    AND e."occurredAt" >= (date_trunc('month', CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Kolkata') AT TIME ZONE 'Asia/Kolkata')
  GROUP BY e."tenantId", e."userId", day, e."moduleCode"
), per_user AS (
  SELECT e."tenantId", e."userId", (e."occurredAt" AT TIME ZONE 'Asia/Kolkata')::date AS day,
         COUNT(*)::int AS actions, MIN(e."occurredAt") AS first_at, MAX(e."occurredAt") AS last_at
  FROM public."ProductUsageEvent" e
  WHERE e."userId" IS NOT NULL
    AND e."occurredAt" >= (date_trunc('month', CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Kolkata') AT TIME ZONE 'Asia/Kolkata')
  GROUP BY e."tenantId", e."userId", day
), modules AS (
  SELECT "tenantId", "userId", day, jsonb_object_agg("moduleCode", cnt) AS module_counts
  FROM per_module GROUP BY "tenantId", "userId", day
)
INSERT INTO public."TenantUserUsageDaily" (
  "id","tenantId","userId","businessDate","meaningfulActionCount","moduleCounts","firstActivityAt","lastActivityAt","lastMeaningfulActivityAt","generatedAt","updatedAt"
)
SELECT md5(u."tenantId"::text || ':' || u."userId"::text || ':usage-day:' || u.day::text)::uuid,
       u."tenantId", u."userId", u.day, u.actions, COALESCE(m.module_counts,'{}'::jsonb), u.first_at, u.last_at, u.last_at, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM per_user u LEFT JOIN modules m USING ("tenantId","userId",day);

DELETE FROM public."TenantUsageDaily"
WHERE "businessDate" >= date_trunc('month', CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Kolkata')::date;

WITH base AS (
  SELECT e."tenantId", (e."occurredAt" AT TIME ZONE 'Asia/Kolkata')::date AS day,
    COUNT(*)::int AS actions,
    COUNT(*) FILTER (WHERE e."eventCode" IN ('PURCHASE_CREATED','MATERIAL_PURCHASE_CREATED'))::int AS purchases,
    COUNT(*) FILTER (WHERE e."eventCode"='PRODUCTION_CREATED')::int AS productions,
    COUNT(*) FILTER (WHERE e."eventCode"='SALE_CREATED')::int AS sales,
    COUNT(*) FILTER (WHERE e."eventCode"='MATERIAL_SALE_CREATED')::int AS material_sales,
    COUNT(*) FILTER (WHERE e."eventCode" IN ('CUSTOMER_PAYMENT_RECEIVED','CUSTOMER_PAYMENT_CREATED'))::int AS customer_payments,
    COUNT(*) FILTER (WHERE e."eventCode"='VENDOR_PAYMENT_CREATED')::int AS vendor_payments,
    COUNT(*) FILTER (WHERE e."eventCode" IN ('LABOUR_WORK_CREATED','LABOUR_WORK_ENTRY_CREATED','LABOUR_BULK_WORK_ENTRY_CREATED'))::int AS labour_work,
    COUNT(*) FILTER (WHERE e."eventCode"='LABOUR_PAYMENT_CREATED')::int AS labour_payments,
    COUNT(*) FILTER (WHERE e."eventCode"='EXPENSE_CREATED')::int AS expenses,
    COUNT(DISTINCT e."userId")::int AS active_users, MIN(e."occurredAt") AS first_at, MAX(e."occurredAt") AS last_at
  FROM public."ProductUsageEvent" e
  WHERE e."occurredAt" >= (date_trunc('month', CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Kolkata') AT TIME ZONE 'Asia/Kolkata')
  GROUP BY e."tenantId", day
), per_module AS (
  SELECT e."tenantId", (e."occurredAt" AT TIME ZONE 'Asia/Kolkata')::date AS day, e."moduleCode", COUNT(*)::int AS cnt
  FROM public."ProductUsageEvent" e
  WHERE e."occurredAt" >= (date_trunc('month', CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Kolkata') AT TIME ZONE 'Asia/Kolkata')
  GROUP BY e."tenantId", day, e."moduleCode"
), modules AS (
  SELECT "tenantId", day, jsonb_object_agg("moduleCode", cnt) AS module_counts FROM per_module GROUP BY "tenantId", day
)
INSERT INTO public."TenantUsageDaily" (
  "id","tenantId","businessDate","activeUsers","meaningfulActiveUsers","meaningfulActionCount","purchaseCount","productionCount","saleCount","materialSaleCount","customerPaymentCount","vendorPaymentCount","labourWorkCount","labourPaymentCount","expenseCount","moduleCounts","firstActivityAt","lastActivityAt","lastMeaningfulActivityAt","generatedAt","updatedAt"
)
SELECT md5(b."tenantId"::text || ':usage-day:' || b.day::text)::uuid, b."tenantId", b.day,
       b.active_users, b.active_users, b.actions, b.purchases, b.productions, b.sales, b.material_sales, b.customer_payments, b.vendor_payments,
       b.labour_work, b.labour_payments, b.expenses, COALESCE(m.module_counts,'{}'::jsonb), b.first_at, b.last_at, b.last_at, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM base b LEFT JOIN modules m USING ("tenantId",day);

CREATE OR REPLACE FUNCTION public."brickops_refresh_tenant_usage_status"(p_tenant_id uuid DEFAULT NULL)
RETURNS integer LANGUAGE plpgsql AS $$
DECLARE
  v_count integer;
BEGIN
  WITH targets AS (
    SELECT t."id" AS tenant_id, t."createdAt" AS created_at
    FROM public."Tenant" t
    WHERE t."deletedAt" IS NULL AND (p_tenant_id IS NULL OR t."id" = p_tenant_id)
  ), metrics AS (
    SELECT x.tenant_id, x.created_at,
      MAX(d."lastActivityAt") AS last_activity,
      MAX(d."lastMeaningfulActivityAt") AS last_meaningful,
      COUNT(*) FILTER (WHERE d."businessDate" >= ((CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Kolkata')::date - 29) AND d."meaningfulActionCount" > 0)::int AS active_days_30,
      COALESCE(SUM(d."meaningfulActionCount") FILTER (WHERE d."businessDate" >= ((CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Kolkata')::date - 29)),0)::int AS current_actions,
      COALESCE(SUM(d."meaningfulActionCount") FILTER (WHERE d."businessDate" BETWEEN ((CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Kolkata')::date - 59) AND ((CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Kolkata')::date - 30)),0)::int AS previous_actions
    FROM targets x LEFT JOIN public."TenantUsageDaily" d ON d."tenantId" = x.tenant_id
    GROUP BY x.tenant_id, x.created_at
  ), enriched AS (
    SELECT m.*,
      COALESCE((SELECT COUNT(DISTINCT u."userId") FROM public."TenantUserUsageDaily" u WHERE u."tenantId"=m.tenant_id AND u."businessDate" >= ((CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Kolkata')::date - 29)),0)::int AS active_users_30,
      COALESCE((SELECT COUNT(DISTINCT e."moduleCode") FROM public."ProductUsageEvent" e WHERE e."tenantId"=m.tenant_id AND e."occurredAt" >= CURRENT_TIMESTAMP - interval '30 days'),0)::int AS modules_30
    FROM metrics m
  )
  INSERT INTO public."TenantUsageStatus" ("tenantId","usageStatus","lastActivityAt","lastMeaningfulActivityAt","activeDays30","activeUsers30","meaningfulActions30","modulesUsed30","trendPercent","reasonCodes","evaluatedAt")
  SELECT e.tenant_id,
    CASE
      WHEN e.created_at >= CURRENT_TIMESTAMP - interval '7 days' THEN 'NEW'
      WHEN e.last_meaningful IS NULL OR e.last_meaningful < CURRENT_TIMESTAMP - interval '14 days' THEN 'INACTIVE'
      WHEN e.previous_actions > 0 AND e.current_actions < e.previous_actions * 0.60 THEN 'DECLINING'
      ELSE 'ACTIVE'
    END,
    e.last_activity, e.last_meaningful, e.active_days_30, e.active_users_30, e.current_actions, e.modules_30,
    CASE WHEN e.previous_actions > 0 THEN round(((e.current_actions - e.previous_actions)::numeric * 100) / e.previous_actions, 2) ELSE NULL END,
    jsonb_build_array(CASE
      WHEN e.created_at >= CURRENT_TIMESTAMP - interval '7 days' THEN 'RECENT_TENANT'
      WHEN e.last_meaningful IS NULL OR e.last_meaningful < CURRENT_TIMESTAMP - interval '14 days' THEN 'NO_MEANINGFUL_ACTIVITY_14D'
      WHEN e.previous_actions > 0 AND e.current_actions < e.previous_actions * 0.60 THEN 'ACTIVITY_DECLINING'
      ELSE 'MEANINGFUL_ACTIVITY_PRESENT'
    END), CURRENT_TIMESTAMP
  FROM enriched e
  ON CONFLICT ("tenantId") DO UPDATE SET
    "usageStatus"=EXCLUDED."usageStatus", "lastActivityAt"=EXCLUDED."lastActivityAt", "lastMeaningfulActivityAt"=EXCLUDED."lastMeaningfulActivityAt",
    "activeDays30"=EXCLUDED."activeDays30", "activeUsers30"=EXCLUDED."activeUsers30", "meaningfulActions30"=EXCLUDED."meaningfulActions30",
    "modulesUsed30"=EXCLUDED."modulesUsed30", "trendPercent"=EXCLUDED."trendPercent", "reasonCodes"=EXCLUDED."reasonCodes", "evaluatedAt"=EXCLUDED."evaluatedAt";
  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
END;
$$;

CREATE OR REPLACE FUNCTION public."brickops_refresh_usage_status_after_daily"()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  PERFORM public."brickops_refresh_tenant_usage_status"(NEW."tenantId");
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS "p2c11_usage_status_refresh" ON public."TenantUsageDaily";
CREATE TRIGGER "p2c11_usage_status_refresh"
AFTER INSERT OR UPDATE ON public."TenantUsageDaily"
FOR EACH ROW EXECUTE FUNCTION public."brickops_refresh_usage_status_after_daily"();

SELECT public."brickops_refresh_tenant_usage_status"(NULL);
