-- P2C-11 hardening: a single business source may consume a given tenant quota only once,
-- regardless of whether the row was created by live metering, migration backfill or reconciliation.
-- The migration intentionally fails closed if pre-existing duplicate source rows are present;
-- use the P2C-11 reconciliation report to investigate rather than silently deleting audit evidence.
CREATE UNIQUE INDEX "TenantQuotaConsumption_tenant_quota_source_key"
ON public."TenantQuotaConsumption" ("tenantId", "quotaCode", "sourceId")
WHERE "sourceId" IS NOT NULL;
