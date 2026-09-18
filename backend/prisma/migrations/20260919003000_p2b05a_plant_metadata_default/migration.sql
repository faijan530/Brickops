-- P2B-05A A04 — additive plant metadata + deterministic default semantics.
ALTER TABLE "Plant"
  ADD COLUMN "latitude" DOUBLE PRECISION,
  ADD COLUMN "longitude" DOUBLE PRECISION,
  ADD COLUMN "timezone" TEXT;

-- An inactive/deleted plant cannot remain the tenant default.
UPDATE "Plant"
SET "isDefault" = false
WHERE "isDefault" = true
  AND (
    "deletedAt" IS NOT NULL
    OR "status" <> 'ACTIVE'::"EntityStatus"
  );

-- Repair any legacy duplicate defaults deterministically, keeping the oldest
-- active non-deleted default.
WITH ranked_defaults AS (
  SELECT
    "id",
    ROW_NUMBER() OVER (
      PARTITION BY "tenantId"
      ORDER BY "createdAt" ASC, "id" ASC
    ) AS rn
  FROM "Plant"
  WHERE "isDefault" = true
    AND "deletedAt" IS NULL
    AND "status" = 'ACTIVE'::"EntityStatus"
)
UPDATE "Plant" p
SET "isDefault" = false
FROM ranked_defaults r
WHERE p."id" = r."id"
  AND r.rn > 1;

-- Backfill a deterministic default for tenants that have active plants but no
-- current default.
WITH missing_defaults AS (
  SELECT DISTINCT ON (p."tenantId")
    p."id",
    p."tenantId"
  FROM "Plant" p
  WHERE p."deletedAt" IS NULL
    AND p."status" = 'ACTIVE'::"EntityStatus"
    AND NOT EXISTS (
      SELECT 1
      FROM "Plant" d
      WHERE d."tenantId" = p."tenantId"
        AND d."isDefault" = true
        AND d."deletedAt" IS NULL
        AND d."status" = 'ACTIVE'::"EntityStatus"
    )
  ORDER BY p."tenantId", p."createdAt" ASC, p."id" ASC
)
UPDATE "Plant" p
SET "isDefault" = true
FROM missing_defaults m
WHERE p."id" = m."id";

CREATE UNIQUE INDEX "Plant_one_default_per_tenant_key"
  ON "Plant"("tenantId")
  WHERE "isDefault" = true AND "deletedAt" IS NULL;
