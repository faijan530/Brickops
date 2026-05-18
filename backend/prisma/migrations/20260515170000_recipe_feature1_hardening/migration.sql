-- Feature 1 hardening: recipe list/detail/idempotency/default safety

CREATE TABLE "ProductionRecipeIdempotency" (
  "id" UUID NOT NULL,
  "tenantId" UUID NOT NULL,
  "recipeId" UUID,
  "idempotencyKey" TEXT NOT NULL,
  "operation" TEXT NOT NULL,
  "requestHash" TEXT NOT NULL,
  "createdBy" UUID NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ProductionRecipeIdempotency_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "ProductionRecipeIdempotency_tenantId_idempotencyKey_key"
  ON "ProductionRecipeIdempotency"("tenantId", "idempotencyKey");

CREATE INDEX "ProductionRecipeIdempotency_tenantId_createdAt_idx"
  ON "ProductionRecipeIdempotency"("tenantId", "createdAt");

ALTER TABLE "ProductionRecipeIdempotency"
ADD CONSTRAINT "ProductionRecipeIdempotency_tenantId_fkey"
FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "ProductionRecipeIdempotency"
ADD CONSTRAINT "ProductionRecipeIdempotency_recipeId_fkey"
FOREIGN KEY ("recipeId") REFERENCES "ProductionRecipe"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- single default enforcement per tenant+brick-size (for non-deleted recipes)
CREATE UNIQUE INDEX "ProductionRecipe_single_default_per_tenant_brick"
  ON "ProductionRecipe"("tenantId", "brickSizeId")
  WHERE "isDefault" = true AND "deletedAt" IS NULL;
