CREATE TABLE IF NOT EXISTS "CustomerSaleIdempotency" (
  "id" UUID NOT NULL,
  "tenantId" UUID NOT NULL,
  "customerId" UUID NOT NULL,
  "idempotencyKey" TEXT NOT NULL,
  "requestHash" TEXT NOT NULL,
  "createdBy" UUID NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "CustomerSaleIdempotency_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "CustomerSaleIdempotency_tenantId_idempotencyKey_key"
  ON "CustomerSaleIdempotency"("tenantId", "idempotencyKey");
CREATE INDEX IF NOT EXISTS "CustomerSaleIdempotency_tenantId_customerId_createdAt_idx"
  ON "CustomerSaleIdempotency"("tenantId", "customerId", "createdAt");

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'CustomerSaleIdempotency_tenantId_fkey') THEN
    ALTER TABLE "CustomerSaleIdempotency"
      ADD CONSTRAINT "CustomerSaleIdempotency_tenantId_fkey"
      FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'CustomerSaleIdempotency_customerId_fkey') THEN
    ALTER TABLE "CustomerSaleIdempotency"
      ADD CONSTRAINT "CustomerSaleIdempotency_customerId_fkey"
      FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;
