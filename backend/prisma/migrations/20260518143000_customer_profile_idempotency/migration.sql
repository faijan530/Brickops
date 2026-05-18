CREATE TABLE IF NOT EXISTS "CustomerProfileIdempotency" (
  "id" UUID NOT NULL,
  "tenantId" UUID NOT NULL,
  "customerId" UUID,
  "idempotencyKey" TEXT NOT NULL,
  "operation" TEXT NOT NULL,
  "requestHash" TEXT NOT NULL,
  "createdBy" UUID NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "CustomerProfileIdempotency_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "CustomerProfileIdempotency_tenantId_idempotencyKey_key"
  ON "CustomerProfileIdempotency"("tenantId", "idempotencyKey");
CREATE INDEX IF NOT EXISTS "CustomerProfileIdempotency_tenantId_createdAt_idx"
  ON "CustomerProfileIdempotency"("tenantId", "createdAt");

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'CustomerProfileIdempotency_tenantId_fkey') THEN
    ALTER TABLE "CustomerProfileIdempotency"
      ADD CONSTRAINT "CustomerProfileIdempotency_tenantId_fkey"
      FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'CustomerProfileIdempotency_customerId_fkey') THEN
    ALTER TABLE "CustomerProfileIdempotency"
      ADD CONSTRAINT "CustomerProfileIdempotency_customerId_fkey"
      FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;
