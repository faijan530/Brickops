import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "../../src/core/prisma/client";
import { createPlatformAdminSession, configurePlatformTestSecrets } from "../helpers/platform-admin-test.utils";
import { registerTenant } from "../helpers/vendor-test.utils";

configurePlatformTestSecrets();
const auth = (token: string) => ({ Authorization: `Bearer ${token}` });

test("P2A-02/P2A-03: platform admin sees self-serve revenue, provider health and tenant billing evidence", async () => {
  const tenant = await registerTenant();
  const admin = await createPlatformAdminSession();
  const priceRows = await prisma.$queryRaw<Array<{ planId: string; priceVersionId: string; amount: Prisma.Decimal; currency: string; providerPlanId: string | null }>>(Prisma.sql`
    SELECT p."id" AS "planId", pv."id" AS "priceVersionId", pv."amount", pv."currency", pv."providerPlanId"
    FROM public."SaasPlan" p
    JOIN billing."SaasPriceVersion" pv ON pv."planId" = p."id"
    WHERE p."code" = 'PLANT' AND pv."billingCycle" = 'MONTHLY'::public."SaasBillingCycle"
      AND pv."validFrom" <= CURRENT_TIMESTAMP AND (pv."validTo" IS NULL OR pv."validTo" > CURRENT_TIMESTAMP)
    ORDER BY pv."version" DESC LIMIT 1
  `);
  const price = priceRows[0];
  assert.ok(price, "seeded PLANT monthly price version must exist");

  const subscription = await prisma.tenantSubscription.update({
    where: { tenantId: tenant.tenantId },
    data: {
      planId: price.planId,
      status: "ACTIVE",
      trialStartedAt: null,
      trialEndsAt: null,
      currentPeriodStart: new Date(),
      currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      cancelAtPeriodEnd: false
    }
  });

  const providerSubscriptionId = `sub_oversight_${randomUUID().replace(/-/g, "")}`;
  const providerPaymentId = `pay_oversight_${randomUUID().replace(/-/g, "")}`;
  const checkoutId = randomUUID();
  const paymentNumber = `TEST-PAY-${Date.now()}-${Math.floor(Math.random() * 10000)}`;

  try {
    await prisma.$executeRaw(Prisma.sql`
      INSERT INTO billing."BillingAccount" (
        "id", "tenantId", "billingName", "billingEmail", "billingMobile", "country", "createdAt", "updatedAt"
      ) VALUES (
        ${randomUUID()}::uuid, ${tenant.tenantId}::uuid, 'Oversight Bricks', 'billing@example.com', '9876543210', 'IN', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
      )
    `);

    await prisma.$executeRaw(Prisma.sql`
      INSERT INTO billing."ProviderSubscription" (
        "id", "tenantId", "subscriptionId", "priceVersionId", "provider", "providerSubscriptionId", "providerPlanId",
        "paymentMethodFamily", "status", "currentStart", "currentEnd", "cancelAtPeriodEnd", "metadata", "createdAt", "updatedAt"
      ) VALUES (
        ${randomUUID()}::uuid, ${tenant.tenantId}::uuid, ${subscription.id}::uuid, ${price.priceVersionId}::uuid,
        'razorpay', ${providerSubscriptionId}, ${price.providerPlanId ?? `plan_test_${price.priceVersionId}`}, 'card', 'ACTIVE',
        CURRENT_TIMESTAMP, CURRENT_TIMESTAMP + INTERVAL '30 days', false, '{}'::jsonb, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
      )
    `);

    await prisma.$executeRaw(Prisma.sql`
      INSERT INTO billing."CheckoutSession" (
        "id", "tenantId", "subscriptionId", "requestedPlanId", "priceVersionId", "billingCycle", "currency",
        "subtotal", "discountAmount", "taxableAmount", "taxAmount", "totalDue", "status", "provider",
        "providerSubscriptionId", "idempotencyKey", "expiresAt", "createdAt", "updatedAt"
      ) VALUES (
        ${checkoutId}::uuid, ${tenant.tenantId}::uuid, ${subscription.id}::uuid, ${price.planId}::uuid, ${price.priceVersionId}::uuid,
        'MONTHLY'::public."SaasBillingCycle", ${price.currency}, ${Number(price.amount)}, 0, ${Number(price.amount)}, 0, ${Number(price.amount)},
        'PROVIDER_PENDING', 'razorpay', ${providerSubscriptionId}, ${`oversight-${randomUUID()}`}, CURRENT_TIMESTAMP + INTERVAL '30 minutes',
        CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
      )
    `);

    await prisma.$executeRaw(Prisma.sql`
      INSERT INTO billing."BillingPayment" (
        "id", "paymentNumber", "tenantId", "subscriptionId", "amount", "currency", "paymentMethod", "provider",
        "providerPaymentId", "providerSubscriptionId", "status", "paidAt", "metadata", "createdAt", "updatedAt"
      ) VALUES (
        ${randomUUID()}::uuid, ${paymentNumber}, ${tenant.tenantId}::uuid, ${subscription.id}::uuid, ${Number(price.amount)}, ${price.currency},
        'card', 'razorpay', ${providerPaymentId}, ${providerSubscriptionId}, 'CONFIRMED', CURRENT_TIMESTAMP, '{}'::jsonb, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
      )
    `);

    const dashboard = await admin.request.get("/api/v1/platform-admin/dashboard").set(auth(admin.token));
    assert.equal(dashboard.status, 200, JSON.stringify(dashboard.body));
    assert.ok(dashboard.body.data.revenueBreakdown.selfServe >= Number(price.amount));
    assert.ok(dashboard.body.data.revenueBreakdown.selfServePayments >= 1);
    assert.ok(dashboard.body.data.billingHealth.pendingCheckouts >= 1);
    assert.ok(dashboard.body.data.billingHealth.activeProviderSubscriptions >= 1);

    const detail = await admin.request.get(`/api/v1/platform-admin/tenants/${tenant.tenantId}`).set(auth(admin.token));
    assert.equal(detail.status, 200, JSON.stringify(detail.body));
    assert.equal(detail.body.data.billing.account.billingName, "Oversight Bricks");
    assert.equal(detail.body.data.billing.providerSubscriptions[0].providerSubscriptionId, providerSubscriptionId);
    assert.equal(detail.body.data.billing.payments.some((row: { providerPaymentId: string }) => row.providerPaymentId === providerPaymentId), true);
    assert.equal(detail.body.data.billing.checkouts.some((row: { id: string }) => row.id === checkoutId), true);
  } finally {
    const free = await prisma.saasPlan.findUnique({ where: { code: "FREE" } });
    if (free) await prisma.tenantSubscription.update({ where: { tenantId: tenant.tenantId }, data: { planId: free.id, status: "ACTIVE", currentPeriodEnd: null, cancelAtPeriodEnd: false } });
    await prisma.$executeRaw(Prisma.sql`DELETE FROM billing."BillingPayment" WHERE "tenantId" = ${tenant.tenantId}::uuid AND "providerPaymentId" = ${providerPaymentId}`);
    await prisma.$executeRaw(Prisma.sql`DELETE FROM billing."CheckoutSession" WHERE "id" = ${checkoutId}::uuid`);
    await prisma.$executeRaw(Prisma.sql`DELETE FROM billing."ProviderSubscription" WHERE "tenantId" = ${tenant.tenantId}::uuid AND "providerSubscriptionId" = ${providerSubscriptionId}`);
    await prisma.$executeRaw(Prisma.sql`DELETE FROM billing."BillingAccount" WHERE "tenantId" = ${tenant.tenantId}::uuid`);
  }
});
