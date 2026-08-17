-- P2A-02: Super Admin, SaaS Billing & Subscription
-- Safety rule: existing tenants are explicitly grandfathered onto LEGACY before enforcement.

-- CreateEnum
CREATE TYPE "PlatformAdminRole" AS ENUM ('SUPER_ADMIN', 'SUPPORT_ADMIN');
CREATE TYPE "SaasBillingCycle" AS ENUM ('MONTHLY', 'YEARLY', 'CUSTOM');
CREATE TYPE "SubscriptionStatus" AS ENUM ('TRIAL', 'ACTIVE', 'PAST_DUE', 'GRACE', 'SUSPENDED', 'EXPIRED', 'CANCELLED');
CREATE TYPE "SubscriptionPaymentMethod" AS ENUM ('UPI', 'BANK_TRANSFER', 'CASH', 'CHEQUE', 'ONLINE', 'OTHER');
CREATE TYPE "SubscriptionPaymentStatus" AS ENUM ('RECORDED', 'CONFIRMED', 'REVERSED');

-- CreateTable
CREATE TABLE "PlatformAdmin" (
    "id" UUID NOT NULL,
    "fullName" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "mobile" TEXT,
    "passwordHash" TEXT NOT NULL,
    "role" "PlatformAdminRole" NOT NULL DEFAULT 'SUPER_ADMIN',
    "permissions" JSONB,
    "status" "EntityStatus" NOT NULL DEFAULT 'ACTIVE',
    "mfaSecretEncrypted" TEXT,
    "mfaEnabled" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "lastLoginAt" TIMESTAMP(3),
    CONSTRAINT "PlatformAdmin_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "PlatformAdminSession" (
    "id" UUID NOT NULL,
    "platformAdminId" UUID NOT NULL,
    "refreshTokenId" TEXT NOT NULL,
    "status" "SessionStatus" NOT NULL DEFAULT 'ACTIVE',
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "ipAddress" TEXT,
    "userAgent" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "revokedAt" TIMESTAMP(3),
    CONSTRAINT "PlatformAdminSession_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "SaasPlan" (
    "id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "billingCycle" "SaasBillingCycle" NOT NULL,
    "price" DECIMAL(14,2) NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'INR',
    "trialDays" INTEGER NOT NULL DEFAULT 0,
    "maxPlants" INTEGER,
    "maxUsers" INTEGER,
    "features" JSONB NOT NULL,
    "status" "EntityStatus" NOT NULL DEFAULT 'ACTIVE',
    "isPublic" BOOLEAN NOT NULL DEFAULT false,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "SaasPlan_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "TenantSubscription" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "planId" UUID NOT NULL,
    "status" "SubscriptionStatus" NOT NULL,
    "trialStartedAt" TIMESTAMP(3),
    "trialEndsAt" TIMESTAMP(3),
    "currentPeriodStart" TIMESTAMP(3),
    "currentPeriodEnd" TIMESTAMP(3),
    "graceEndsAt" TIMESTAMP(3),
    "cancelAtPeriodEnd" BOOLEAN NOT NULL DEFAULT false,
    "cancelledAt" TIMESTAMP(3),
    "suspendedAt" TIMESTAMP(3),
    "suspensionReason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "TenantSubscription_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "SubscriptionPayment" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "subscriptionId" UUID NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'INR',
    "paymentMethod" "SubscriptionPaymentMethod" NOT NULL,
    "paymentDate" TIMESTAMP(3) NOT NULL,
    "provider" TEXT,
    "providerReference" TEXT,
    "receiptReference" TEXT,
    "status" "SubscriptionPaymentStatus" NOT NULL DEFAULT 'RECORDED',
    "recordedByPlatformAdminId" UUID NOT NULL,
    "notes" TEXT,
    "idempotencyKey" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reversedAt" TIMESTAMP(3),
    "reversedBy" UUID,
    "reversalReason" TEXT,
    CONSTRAINT "SubscriptionPayment_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "SubscriptionEvent" (
    "id" UUID NOT NULL,
    "tenantId" UUID NOT NULL,
    "subscriptionId" UUID NOT NULL,
    "eventType" TEXT NOT NULL,
    "previousStatus" "SubscriptionStatus",
    "newStatus" "SubscriptionStatus",
    "metadata" JSONB,
    "reason" TEXT,
    "idempotencyKey" TEXT,
    "actorPlatformAdminId" UUID,
    "correlationId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "SubscriptionEvent_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "PlatformAdminAuditLog" (
    "id" UUID NOT NULL,
    "platformAdminId" UUID NOT NULL,
    "tenantId" UUID,
    "action" TEXT NOT NULL,
    "entityType" TEXT NOT NULL,
    "entityId" TEXT,
    "oldValue" JSONB,
    "newValue" JSONB,
    "reason" TEXT,
    "correlationId" TEXT,
    "ipAddress" TEXT,
    "userAgent" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PlatformAdminAuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "PlatformAdmin_email_key" ON "PlatformAdmin"("email");
CREATE UNIQUE INDEX "PlatformAdmin_mobile_key" ON "PlatformAdmin"("mobile");
CREATE INDEX "PlatformAdmin_status_idx" ON "PlatformAdmin"("status");
CREATE INDEX "PlatformAdmin_role_status_idx" ON "PlatformAdmin"("role", "status");
CREATE UNIQUE INDEX "PlatformAdminSession_refreshTokenId_key" ON "PlatformAdminSession"("refreshTokenId");
CREATE INDEX "PlatformAdminSession_platformAdminId_status_idx" ON "PlatformAdminSession"("platformAdminId", "status");
CREATE INDEX "PlatformAdminSession_expiresAt_idx" ON "PlatformAdminSession"("expiresAt");
CREATE UNIQUE INDEX "SaasPlan_code_key" ON "SaasPlan"("code");
CREATE INDEX "SaasPlan_status_isPublic_sortOrder_idx" ON "SaasPlan"("status", "isPublic", "sortOrder");
CREATE UNIQUE INDEX "TenantSubscription_tenantId_key" ON "TenantSubscription"("tenantId");
CREATE INDEX "TenantSubscription_status_currentPeriodEnd_idx" ON "TenantSubscription"("status", "currentPeriodEnd");
CREATE INDEX "TenantSubscription_planId_status_idx" ON "TenantSubscription"("planId", "status");
CREATE INDEX "TenantSubscription_trialEndsAt_idx" ON "TenantSubscription"("trialEndsAt");
CREATE UNIQUE INDEX "SubscriptionPayment_tenantId_idempotencyKey_key" ON "SubscriptionPayment"("tenantId", "idempotencyKey");
CREATE INDEX "SubscriptionPayment_tenantId_paymentDate_idx" ON "SubscriptionPayment"("tenantId", "paymentDate");
CREATE INDEX "SubscriptionPayment_subscriptionId_paymentDate_idx" ON "SubscriptionPayment"("subscriptionId", "paymentDate");
CREATE INDEX "SubscriptionPayment_status_paymentDate_idx" ON "SubscriptionPayment"("status", "paymentDate");
CREATE UNIQUE INDEX "SubscriptionEvent_tenantId_idempotencyKey_key" ON "SubscriptionEvent"("tenantId", "idempotencyKey");
CREATE INDEX "SubscriptionEvent_tenantId_createdAt_idx" ON "SubscriptionEvent"("tenantId", "createdAt");
CREATE INDEX "SubscriptionEvent_subscriptionId_createdAt_idx" ON "SubscriptionEvent"("subscriptionId", "createdAt");
CREATE INDEX "SubscriptionEvent_eventType_createdAt_idx" ON "SubscriptionEvent"("eventType", "createdAt");
CREATE INDEX "PlatformAdminAuditLog_platformAdminId_createdAt_idx" ON "PlatformAdminAuditLog"("platformAdminId", "createdAt");
CREATE INDEX "PlatformAdminAuditLog_tenantId_createdAt_idx" ON "PlatformAdminAuditLog"("tenantId", "createdAt");
CREATE INDEX "PlatformAdminAuditLog_action_createdAt_idx" ON "PlatformAdminAuditLog"("action", "createdAt");

-- AddForeignKey
ALTER TABLE "PlatformAdminSession" ADD CONSTRAINT "PlatformAdminSession_platformAdminId_fkey" FOREIGN KEY ("platformAdminId") REFERENCES "PlatformAdmin"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "TenantSubscription" ADD CONSTRAINT "TenantSubscription_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "TenantSubscription" ADD CONSTRAINT "TenantSubscription_planId_fkey" FOREIGN KEY ("planId") REFERENCES "SaasPlan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "SubscriptionPayment" ADD CONSTRAINT "SubscriptionPayment_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "SubscriptionPayment" ADD CONSTRAINT "SubscriptionPayment_subscriptionId_fkey" FOREIGN KEY ("subscriptionId") REFERENCES "TenantSubscription"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "SubscriptionPayment" ADD CONSTRAINT "SubscriptionPayment_recordedByPlatformAdminId_fkey" FOREIGN KEY ("recordedByPlatformAdminId") REFERENCES "PlatformAdmin"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "SubscriptionPayment" ADD CONSTRAINT "SubscriptionPayment_reversedBy_fkey" FOREIGN KEY ("reversedBy") REFERENCES "PlatformAdmin"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "SubscriptionEvent" ADD CONSTRAINT "SubscriptionEvent_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "SubscriptionEvent" ADD CONSTRAINT "SubscriptionEvent_subscriptionId_fkey" FOREIGN KEY ("subscriptionId") REFERENCES "TenantSubscription"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "SubscriptionEvent" ADD CONSTRAINT "SubscriptionEvent_actorPlatformAdminId_fkey" FOREIGN KEY ("actorPlatformAdminId") REFERENCES "PlatformAdmin"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "PlatformAdminAuditLog" ADD CONSTRAINT "PlatformAdminAuditLog_platformAdminId_fkey" FOREIGN KEY ("platformAdminId") REFERENCES "PlatformAdmin"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "PlatformAdminAuditLog" ADD CONSTRAINT "PlatformAdminAuditLog_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Seed non-public system plans. Commercial pricing remains admin-configurable.
INSERT INTO "SaasPlan" (
    "id", "code", "name", "billingCycle", "price", "currency", "trialDays",
    "maxPlants", "maxUsers", "features", "status", "isPublic", "sortOrder", "createdAt", "updatedAt"
) VALUES
(
    '00000000-0000-4000-8000-000000000001', 'LEGACY', 'Legacy / Grandfathered', 'CUSTOM', 0, 'INR', 0,
    NULL, NULL,
    '{"advancedReports":true,"exports":true,"offlinePwa":true,"notifications":true,"transport":true}'::jsonb,
    'ACTIVE', false, 999, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
),
(
    '00000000-0000-4000-8000-000000000002', 'STARTER', 'Starter Trial', 'MONTHLY', 0, 'INR', 14,
    1, 5,
    '{"advancedReports":true,"exports":true,"offlinePwa":true,"notifications":true,"transport":false}'::jsonb,
    'ACTIVE', false, 10, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
)
ON CONFLICT ("code") DO NOTHING;

-- Grandfather every existing non-deleted tenant before subscription enforcement is introduced.
-- Reusing tenant UUID as the subscription UUID makes the migration deterministic without requiring a DB UUID extension.
INSERT INTO "TenantSubscription" (
    "id", "tenantId", "planId", "status", "currentPeriodStart", "currentPeriodEnd",
    "cancelAtPeriodEnd", "createdAt", "updatedAt"
)
SELECT
    t."id",
    t."id",
    '00000000-0000-4000-8000-000000000001',
    'ACTIVE',
    t."createdAt",
    TIMESTAMP '2099-12-31 23:59:59.999',
    false,
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP
FROM "Tenant" t
WHERE t."deletedAt" IS NULL
ON CONFLICT ("tenantId") DO NOTHING;

-- Preserve explicit lifecycle evidence for the backfill.
INSERT INTO "SubscriptionEvent" (
    "id", "tenantId", "subscriptionId", "eventType", "newStatus", "metadata", "reason", "idempotencyKey", "createdAt"
)
SELECT
    t."id",
    t."id",
    s."id",
    'MIGRATED_LEGACY',
    'ACTIVE',
    jsonb_build_object('planCode', 'LEGACY', 'migration', 'P2A-02'),
    'Grandfathered during P2A-02 SaaS subscription rollout',
    'p2a02-legacy-migration',
    CURRENT_TIMESTAMP
FROM "Tenant" t
JOIN "TenantSubscription" s ON s."tenantId" = t."id"
WHERE t."deletedAt" IS NULL
ON CONFLICT ("id") DO NOTHING;
