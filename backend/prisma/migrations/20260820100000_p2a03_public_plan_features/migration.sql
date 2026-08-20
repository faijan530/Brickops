-- Public pricing features are explicit platform-admin-managed catalogue data.
-- Do not infer or seed marketing copy from entitlement flags; existing plans start with
-- no public feature bullets until a platform administrator defines the list.

CREATE TABLE billing."SaasPlanPublicFeature" (
  "id" UUID NOT NULL,
  "planId" UUID NOT NULL,
  "label" TEXT NOT NULL,
  "sortOrder" INTEGER NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "SaasPlanPublicFeature_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "SaasPlanPublicFeature_planId_fkey"
    FOREIGN KEY ("planId") REFERENCES public."SaasPlan"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "SaasPlanPublicFeature_label_check"
    CHECK (char_length(btrim("label")) BETWEEN 1 AND 120),
  CONSTRAINT "SaasPlanPublicFeature_sort_order_check"
    CHECK ("sortOrder" >= 0)
);

CREATE UNIQUE INDEX "SaasPlanPublicFeature_plan_sort_key"
  ON billing."SaasPlanPublicFeature"("planId", "sortOrder");

CREATE INDEX "SaasPlanPublicFeature_plan_idx"
  ON billing."SaasPlanPublicFeature"("planId");
