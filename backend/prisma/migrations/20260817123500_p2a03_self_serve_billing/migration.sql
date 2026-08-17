-- P2A-03/P2A-02 commercial enhancement: FREE + versioned self-serve billing.
-- Existing P2A-02 subscription/payment evidence remains authoritative historical data.
-- New commerce/provider documents live in a dedicated billing schema.

CREATE SCHEMA IF NOT EXISTS "billing";

-- Genuine FREE entry plan. Standard paid plans are seeded only when absent so an
-- administrator-created plan with the same stable code is never overwritten.
INSERT INTO public."SaasPlan" (
  "id", "code", "name", "billingCycle", "price", "currency", "trialDays",
  "maxPlants", "maxUsers", "features", "status", "isPublic", "sortOrder", "createdAt", "updatedAt"
) VALUES
  ('00000000-0000-4000-8000-0000000000f0', 'FREE', 'Free', 'MONTHLY', 0, 'INR', 0, 1, NULL,
   '{"advancedReports":false,"exports":false,"offlinePwa":false,"notifications":false,"transport":false}'::jsonb,
   'ACTIVE', true, 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('00000000-0000-4000-8000-0000000000a1', 'PLANT', 'Plant', 'MONTHLY', 2499, 'INR', 0, 1, NULL,
   '{"advancedReports":false,"exports":true,"offlinePwa":false,"notifications":false,"transport":false}'::jsonb,
   'ACTIVE', true, 10, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('00000000-0000-4000-8000-0000000000a2', 'PRO', 'Pro', 'MONTHLY', 4499, 'INR', 0, 1, NULL,
   '{"advancedReports":true,"exports":true,"offlinePwa":false,"notifications":false,"transport":false}'::jsonb,
   'ACTIVE', true, 20, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('00000000-0000-4000-8000-0000000000a3', 'MULTI_PLANT', 'Multi-Plant', 'MONTHLY', 8999, 'INR', 0, 3, NULL,
   '{"advancedReports":true,"exports":true,"offlinePwa":false,"notifications":false,"transport":false}'::jsonb,
   'ACTIVE', true, 30, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT ("code") DO NOTHING;

CREATE TABLE "billing"."SaasPriceVersion" (
  "id" UUID NOT NULL,
  "planId" UUID NOT NULL,
  "version" INTEGER NOT NULL,
  "billingCycle" public."SaasBillingCycle" NOT NULL,
  "amount" DECIMAL(14,2) NOT NULL,
  "currency" TEXT NOT NULL DEFAULT 'INR',
  "taxBehavior" TEXT NOT NULL DEFAULT 'EXCLUSIVE',
  "validFrom" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "validTo" TIMESTAMP(3),
  "isDefault" BOOLEAN NOT NULL DEFAULT false,
  "provider" TEXT,
  "providerPlanId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "SaasPriceVersion_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "SaasPriceVersion_planId_fkey" FOREIGN KEY ("planId") REFERENCES public."SaasPlan"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "SaasPriceVersion_amount_nonnegative" CHECK ("amount" >= 0),
  CONSTRAINT "SaasPriceVersion_version_positive" CHECK ("version" > 0)
);

CREATE UNIQUE INDEX "SaasPriceVersion_plan_version_key" ON "billing"."SaasPriceVersion"("planId", "version");
CREATE UNIQUE INDEX "SaasPriceVersion_provider_plan_key" ON "billing"."SaasPriceVersion"("provider", "providerPlanId") WHERE "providerPlanId" IS NOT NULL;
CREATE INDEX "SaasPriceVersion_public_lookup_idx" ON "billing"."SaasPriceVersion"("planId", "billingCycle", "validFrom", "validTo");

-- Recommended launch price hypotheses. They remain versioned/configurable rather than
-- hard-coded business logic. New versions supersede these without rewriting history.
INSERT INTO "billing"."SaasPriceVersion" ("id", "planId", "version", "billingCycle", "amount", "currency", "taxBehavior", "isDefault")
SELECT '00000000-0000-4000-8100-000000000001', "id", 1, 'MONTHLY', 0, 'INR', 'EXCLUSIVE', true
FROM public."SaasPlan" WHERE "code" = 'FREE'
ON CONFLICT ("planId", "version") DO NOTHING;

INSERT INTO "billing"."SaasPriceVersion" ("id", "planId", "version", "billingCycle", "amount", "currency", "taxBehavior", "isDefault")
SELECT '00000000-0000-4000-8100-000000000011', "id", 1, 'MONTHLY', 2499, 'INR', 'EXCLUSIVE', true
FROM public."SaasPlan" WHERE "code" = 'PLANT'
ON CONFLICT ("planId", "version") DO NOTHING;

INSERT INTO "billing"."SaasPriceVersion" ("id", "planId", "version", "billingCycle", "amount", "currency", "taxBehavior", "isDefault")
SELECT '00000000-0000-4000-8100-000000000012', "id", 2, 'YEARLY', 24990, 'INR', 'EXCLUSIVE', true
FROM public."SaasPlan" WHERE "code" = 'PLANT'
ON CONFLICT ("planId", "version") DO NOTHING;

INSERT INTO "billing"."SaasPriceVersion" ("id", "planId", "version", "billingCycle", "amount", "currency", "taxBehavior", "isDefault")
SELECT '00000000-0000-4000-8100-000000000021', "id", 1, 'MONTHLY', 4499, 'INR', 'EXCLUSIVE', true
FROM public."SaasPlan" WHERE "code" = 'PRO'
ON CONFLICT ("planId", "version") DO NOTHING;

INSERT INTO "billing"."SaasPriceVersion" ("id", "planId", "version", "billingCycle", "amount", "currency", "taxBehavior", "isDefault")
SELECT '00000000-0000-4000-8100-000000000022', "id", 2, 'YEARLY', 44990, 'INR', 'EXCLUSIVE', true
FROM public."SaasPlan" WHERE "code" = 'PRO'
ON CONFLICT ("planId", "version") DO NOTHING;

INSERT INTO "billing"."SaasPriceVersion" ("id", "planId", "version", "billingCycle", "amount", "currency", "taxBehavior", "isDefault")
SELECT '00000000-0000-4000-8100-000000000031', "id", 1, 'MONTHLY', 8999, 'INR', 'EXCLUSIVE', true
FROM public."SaasPlan" WHERE "code" = 'MULTI_PLANT'
ON CONFLICT ("planId", "version") DO NOTHING;

INSERT INTO "billing"."SaasPriceVersion" ("id", "planId", "version", "billingCycle", "amount", "currency", "taxBehavior", "isDefault")
SELECT '00000000-0000-4000-8100-000000000032', "id", 2, 'YEARLY', 89990, 'INR', 'EXCLUSIVE', true
FROM public."SaasPlan" WHERE "code" = 'MULTI_PLANT'
ON CONFLICT ("planId", "version") DO NOTHING;

CREATE TABLE "billing"."BillingAccount" (
  "id" UUID NOT NULL,
  "tenantId" UUID NOT NULL,
  "billingName" TEXT NOT NULL,
  "billingEmail" TEXT,
  "billingMobile" TEXT NOT NULL,
  "gstin" TEXT,
  "addressLine1" TEXT,
  "addressLine2" TEXT,
  "city" TEXT,
  "state" TEXT,
  "stateCode" TEXT,
  "postalCode" TEXT,
  "country" TEXT NOT NULL DEFAULT 'IN',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "BillingAccount_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "BillingAccount_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES public."Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "BillingAccount_tenantId_key" ON "billing"."BillingAccount"("tenantId");

CREATE TABLE "billing"."CheckoutSession" (
  "id" UUID NOT NULL,
  "tenantId" UUID NOT NULL,
  "subscriptionId" UUID NOT NULL,
  "requestedPlanId" UUID NOT NULL,
  "priceVersionId" UUID NOT NULL,
  "billingCycle" public."SaasBillingCycle" NOT NULL,
  "currency" TEXT NOT NULL,
  "subtotal" DECIMAL(14,2) NOT NULL,
  "discountAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
  "taxableAmount" DECIMAL(14,2) NOT NULL,
  "taxAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
  "totalDue" DECIMAL(14,2) NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'CREATED',
  "provider" TEXT,
  "providerSubscriptionId" TEXT,
  "providerOrderId" TEXT,
  "providerPaymentId" TEXT,
  "idempotencyKey" TEXT NOT NULL,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "completedAt" TIMESTAMP(3),
  CONSTRAINT "CheckoutSession_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "CheckoutSession_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES public."Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "CheckoutSession_subscriptionId_fkey" FOREIGN KEY ("subscriptionId") REFERENCES public."TenantSubscription"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "CheckoutSession_requestedPlanId_fkey" FOREIGN KEY ("requestedPlanId") REFERENCES public."SaasPlan"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "CheckoutSession_priceVersionId_fkey" FOREIGN KEY ("priceVersionId") REFERENCES "billing"."SaasPriceVersion"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "CheckoutSession_status_check" CHECK ("status" IN ('CREATED','PROVIDER_PENDING','AUTHORIZATION_PENDING','CONFIRMING','COMPLETED','FAILED','CANCELLED','EXPIRED')),
  CONSTRAINT "CheckoutSession_amounts_check" CHECK ("subtotal" >= 0 AND "discountAmount" >= 0 AND "taxableAmount" >= 0 AND "taxAmount" >= 0 AND "totalDue" >= 0)
);
CREATE UNIQUE INDEX "CheckoutSession_tenant_idempotency_key" ON "billing"."CheckoutSession"("tenantId", "idempotencyKey");
CREATE UNIQUE INDEX "CheckoutSession_provider_order_key" ON "billing"."CheckoutSession"("provider", "providerOrderId") WHERE "providerOrderId" IS NOT NULL;
CREATE INDEX "CheckoutSession_tenant_created_idx" ON "billing"."CheckoutSession"("tenantId", "createdAt" DESC);
CREATE INDEX "CheckoutSession_status_expires_idx" ON "billing"."CheckoutSession"("status", "expiresAt");

CREATE TABLE "billing"."ProviderSubscription" (
  "id" UUID NOT NULL,
  "tenantId" UUID NOT NULL,
  "subscriptionId" UUID NOT NULL,
  "priceVersionId" UUID NOT NULL,
  "provider" TEXT NOT NULL,
  "providerSubscriptionId" TEXT NOT NULL,
  "providerPlanId" TEXT,
  "paymentMethodFamily" TEXT,
  "status" TEXT NOT NULL,
  "currentStart" TIMESTAMP(3),
  "currentEnd" TIMESTAMP(3),
  "cancelAtPeriodEnd" BOOLEAN NOT NULL DEFAULT false,
  "metadata" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ProviderSubscription_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ProviderSubscription_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES public."Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "ProviderSubscription_subscriptionId_fkey" FOREIGN KEY ("subscriptionId") REFERENCES public."TenantSubscription"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "ProviderSubscription_priceVersionId_fkey" FOREIGN KEY ("priceVersionId") REFERENCES "billing"."SaasPriceVersion"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "ProviderSubscription_provider_id_key" ON "billing"."ProviderSubscription"("provider", "providerSubscriptionId");
CREATE INDEX "ProviderSubscription_tenant_status_idx" ON "billing"."ProviderSubscription"("tenantId", "status");

CREATE TABLE "billing"."SubscriptionInvoice" (
  "id" UUID NOT NULL,
  "invoiceNumber" TEXT NOT NULL,
  "financialYear" TEXT NOT NULL,
  "tenantId" UUID NOT NULL,
  "subscriptionId" UUID NOT NULL,
  "priceVersionId" UUID NOT NULL,
  "checkoutSessionId" UUID,
  "providerInvoiceId" TEXT,
  "providerInvoiceUrl" TEXT,
  "status" TEXT NOT NULL,
  "currency" TEXT NOT NULL,
  "subtotal" DECIMAL(14,2) NOT NULL,
  "discountAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
  "taxableAmount" DECIMAL(14,2) NOT NULL,
  "cgstAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
  "sgstAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
  "igstAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
  "totalTax" DECIMAL(14,2) NOT NULL DEFAULT 0,
  "totalAmount" DECIMAL(14,2) NOT NULL,
  "placeOfSupply" TEXT,
  "supplierSnapshot" JSONB NOT NULL,
  "recipientSnapshot" JSONB NOT NULL,
  "lineItems" JSONB NOT NULL,
  "periodStart" TIMESTAMP(3),
  "periodEnd" TIMESTAMP(3),
  "issuedAt" TIMESTAMP(3) NOT NULL,
  "paidAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "SubscriptionInvoice_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "SubscriptionInvoice_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES public."Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "SubscriptionInvoice_subscriptionId_fkey" FOREIGN KEY ("subscriptionId") REFERENCES public."TenantSubscription"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "SubscriptionInvoice_priceVersionId_fkey" FOREIGN KEY ("priceVersionId") REFERENCES "billing"."SaasPriceVersion"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "SubscriptionInvoice_checkoutSessionId_fkey" FOREIGN KEY ("checkoutSessionId") REFERENCES "billing"."CheckoutSession"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "SubscriptionInvoice_status_check" CHECK ("status" IN ('ISSUED','PAID','VOID','REFUNDED','PARTIALLY_REFUNDED'))
);
CREATE UNIQUE INDEX "SubscriptionInvoice_number_key" ON "billing"."SubscriptionInvoice"("invoiceNumber");
CREATE UNIQUE INDEX "SubscriptionInvoice_provider_key" ON "billing"."SubscriptionInvoice"("providerInvoiceId") WHERE "providerInvoiceId" IS NOT NULL;
CREATE INDEX "SubscriptionInvoice_tenant_issued_idx" ON "billing"."SubscriptionInvoice"("tenantId", "issuedAt" DESC);

CREATE TABLE "billing"."BillingPayment" (
  "id" UUID NOT NULL,
  "paymentNumber" TEXT NOT NULL,
  "tenantId" UUID NOT NULL,
  "subscriptionId" UUID NOT NULL,
  "invoiceId" UUID,
  "checkoutSessionId" UUID,
  "amount" DECIMAL(14,2) NOT NULL,
  "currency" TEXT NOT NULL,
  "paymentMethod" TEXT,
  "provider" TEXT NOT NULL,
  "providerPaymentId" TEXT NOT NULL,
  "providerOrderId" TEXT,
  "providerSubscriptionId" TEXT,
  "status" TEXT NOT NULL,
  "paidAt" TIMESTAMP(3),
  "metadata" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "BillingPayment_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "BillingPayment_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES public."Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "BillingPayment_subscriptionId_fkey" FOREIGN KEY ("subscriptionId") REFERENCES public."TenantSubscription"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "BillingPayment_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES "billing"."SubscriptionInvoice"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "BillingPayment_checkoutSessionId_fkey" FOREIGN KEY ("checkoutSessionId") REFERENCES "billing"."CheckoutSession"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "BillingPayment_amount_positive" CHECK ("amount" > 0),
  CONSTRAINT "BillingPayment_status_check" CHECK ("status" IN ('CONFIRMED','FAILED','REFUNDED','PARTIALLY_REFUNDED'))
);
CREATE UNIQUE INDEX "BillingPayment_number_key" ON "billing"."BillingPayment"("paymentNumber");
CREATE UNIQUE INDEX "BillingPayment_provider_payment_key" ON "billing"."BillingPayment"("provider", "providerPaymentId");
CREATE INDEX "BillingPayment_tenant_created_idx" ON "billing"."BillingPayment"("tenantId", "createdAt" DESC);

CREATE TABLE "billing"."PaymentReceipt" (
  "id" UUID NOT NULL,
  "receiptNumber" TEXT NOT NULL,
  "tenantId" UUID NOT NULL,
  "invoiceId" UUID NOT NULL,
  "paymentId" UUID NOT NULL,
  "amount" DECIMAL(14,2) NOT NULL,
  "currency" TEXT NOT NULL,
  "paymentMethod" TEXT,
  "provider" TEXT NOT NULL,
  "providerPaymentId" TEXT NOT NULL,
  "paidAt" TIMESTAMP(3) NOT NULL,
  "supplierSnapshot" JSONB NOT NULL,
  "recipientSnapshot" JSONB NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "PaymentReceipt_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "PaymentReceipt_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES public."Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "PaymentReceipt_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES "billing"."SubscriptionInvoice"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "PaymentReceipt_paymentId_fkey" FOREIGN KEY ("paymentId") REFERENCES "billing"."BillingPayment"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "PaymentReceipt_number_key" ON "billing"."PaymentReceipt"("receiptNumber");
CREATE UNIQUE INDEX "PaymentReceipt_payment_key" ON "billing"."PaymentReceipt"("paymentId");
CREATE INDEX "PaymentReceipt_tenant_created_idx" ON "billing"."PaymentReceipt"("tenantId", "createdAt" DESC);

CREATE TABLE "billing"."PaymentWebhookEvent" (
  "id" UUID NOT NULL,
  "provider" TEXT NOT NULL,
  "providerEventId" TEXT NOT NULL,
  "eventType" TEXT NOT NULL,
  "payload" JSONB NOT NULL,
  "signatureVerified" BOOLEAN NOT NULL,
  "processingStatus" TEXT NOT NULL DEFAULT 'RECEIVED',
  "duplicateDeliveryCount" INTEGER NOT NULL DEFAULT 0,
  "firstReceivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "lastReceivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "processedAt" TIMESTAMP(3),
  "errorCode" TEXT,
  "retryCount" INTEGER NOT NULL DEFAULT 0,
  CONSTRAINT "PaymentWebhookEvent_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "PaymentWebhookEvent_status_check" CHECK ("processingStatus" IN ('RECEIVED','PROCESSED','DUPLICATE','FAILED'))
);
CREATE UNIQUE INDEX "PaymentWebhookEvent_provider_event_key" ON "billing"."PaymentWebhookEvent"("provider", "providerEventId");
CREATE INDEX "PaymentWebhookEvent_status_received_idx" ON "billing"."PaymentWebhookEvent"("processingStatus", "firstReceivedAt");

CREATE TABLE "billing"."SubscriptionChangeRequest" (
  "id" UUID NOT NULL,
  "tenantId" UUID NOT NULL,
  "subscriptionId" UUID NOT NULL,
  "fromPlanId" UUID NOT NULL,
  "toPlanId" UUID NOT NULL,
  "toPriceVersionId" UUID NOT NULL,
  "changeType" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'PREVIEWED',
  "effectiveAt" TIMESTAMP(3) NOT NULL,
  "preview" JSONB NOT NULL,
  "providerReplacementRequired" BOOLEAN NOT NULL DEFAULT false,
  "checkoutSessionId" UUID,
  "idempotencyKey" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "completedAt" TIMESTAMP(3),
  CONSTRAINT "SubscriptionChangeRequest_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "SubscriptionChangeRequest_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES public."Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "SubscriptionChangeRequest_subscriptionId_fkey" FOREIGN KEY ("subscriptionId") REFERENCES public."TenantSubscription"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "SubscriptionChangeRequest_fromPlanId_fkey" FOREIGN KEY ("fromPlanId") REFERENCES public."SaasPlan"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "SubscriptionChangeRequest_toPlanId_fkey" FOREIGN KEY ("toPlanId") REFERENCES public."SaasPlan"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "SubscriptionChangeRequest_toPriceVersionId_fkey" FOREIGN KEY ("toPriceVersionId") REFERENCES "billing"."SaasPriceVersion"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "SubscriptionChangeRequest_checkoutSessionId_fkey" FOREIGN KEY ("checkoutSessionId") REFERENCES "billing"."CheckoutSession"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "SubscriptionChangeRequest_type_check" CHECK ("changeType" IN ('UPGRADE','DOWNGRADE','TO_FREE','CANCEL','RESUME')),
  CONSTRAINT "SubscriptionChangeRequest_status_check" CHECK ("status" IN ('PREVIEWED','PENDING_PAYMENT','SCHEDULED','COMPLETED','CANCELLED','FAILED'))
);
CREATE UNIQUE INDEX "SubscriptionChangeRequest_tenant_idempotency_key" ON "billing"."SubscriptionChangeRequest"("tenantId", "idempotencyKey");
CREATE INDEX "SubscriptionChangeRequest_tenant_created_idx" ON "billing"."SubscriptionChangeRequest"("tenantId", "createdAt" DESC);

CREATE TABLE "billing"."BillingCounter" (
  "financialYear" TEXT NOT NULL,
  "counterType" TEXT NOT NULL,
  "lastSequence" INTEGER NOT NULL DEFAULT 0,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "BillingCounter_pkey" PRIMARY KEY ("financialYear", "counterType"),
  CONSTRAINT "BillingCounter_type_check" CHECK ("counterType" IN ('INVOICE','PAYMENT','RECEIPT'))
);
