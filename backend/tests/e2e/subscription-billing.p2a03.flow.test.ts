import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
import supertest from "supertest";
import { app } from "../../src/app";
import { config } from "../../src/core/config";
import { prisma } from "../../src/core/prisma/client";
import { TEST_TRIAL_PLAN_CODE, testRegistrationPlan } from "../helpers/vendor-test.utils";

const request = supertest(app);
const password = "Password@123";
const mobile = () => "9" + Math.floor(100000000 + Math.random() * 900000000).toString();

async function registerLogin(label: string) {
  const ownerMobile = mobile();
  const acquisitionPlan = await testRegistrationPlan();
  const register = await request.post("/api/v1/auth/register").send({
    businessName: `${label} Bricks`,
    ownerName: "Owner",
    mobile: ownerMobile,
    password,
    ...acquisitionPlan
  });
  assert.equal(register.status, 201, JSON.stringify(register.body));
  const login = await request.post("/api/v1/auth/login").send({ identifier: ownerMobile, password });
  assert.equal(login.status, 200, JSON.stringify(login.body));
  const user = await prisma.user.findUniqueOrThrow({ where: { mobile: ownerMobile } });
  return { tenantId: user.tenantId, token: (login.body.data.accessToken ?? login.body.data.tokens?.accessToken) as string };
}

async function createPaidPlan() {
  const code = `P2A03_E2E_${Date.now()}_${Math.floor(Math.random() * 10000)}`;
  const plan = await prisma.saasPlan.create({
    data: {
      code,
      name: "P2A03 E2E Plant",
      billingCycle: "MONTHLY",
      price: 2500,
      currency: "INR",
      trialDays: 0,
      maxPlants: 1,
      maxUsers: 10,
      features: { advancedReports: true, exports: true },
      status: "ACTIVE",
      isPublic: true,
      sortOrder: 850
    }
  });
  const priceVersionId = randomUUID();
  await prisma.$executeRaw(Prisma.sql`
    INSERT INTO billing."SaasPriceVersion" (
      "id", "planId", "version", "billingCycle", "amount", "currency", "taxBehavior", "isDefault", "validFrom", "createdAt"
    ) VALUES (
      ${priceVersionId}::uuid, ${plan.id}::uuid, 1, 'MONTHLY'::public."SaasBillingCycle", 2500, 'INR', 'EXCLUSIVE', true,
      CURRENT_TIMESTAMP - INTERVAL '1 minute', CURRENT_TIMESTAMP
    )
  `);
  return { plan, priceVersionId };
}

test("P2A-03 paid self-serve E2E: paid trial activates, receives immutable documents, retry is idempotent and BOLA is denied", async () => {
  const oldProvider = config.BILLING_PROVIDER;
  const oldRate = config.BILLING_GST_RATE_BPS;
  const oldSellerGstin = config.BILLING_SELLER_GSTIN;
  const oldSellerStateCode = config.BILLING_SELLER_STATE_CODE;
  (config as any).BILLING_PROVIDER = "stub";
  (config as any).BILLING_GST_RATE_BPS = 1800;
  (config as any).BILLING_SELLER_GSTIN = "23ABCDE1234F1Z5";
  (config as any).BILLING_SELLER_STATE_CODE = "23";

  const paid = await createPaidPlan();
  let buyerTenantId: string | null = null;
  let otherTenantId: string | null = null;

  try {
    const buyer = await registerLogin("Buyer");
    const other = await registerLogin("Other");
    buyerTenantId = buyer.tenantId;
    otherTenantId = other.tenantId;
    const buyerHeaders = { Authorization: `Bearer ${buyer.token}` };
    const otherHeaders = { Authorization: `Bearer ${other.token}` };

    const before = await request.get("/api/v1/subscription/me").set(buyerHeaders);
    assert.equal(before.status, 200, JSON.stringify(before.body));
    assert.equal(before.body.data.plan.code, TEST_TRIAL_PLAN_CODE);
    assert.equal(before.body.data.effectiveStatus, "TRIAL");

    const profile = await request.patch("/api/v1/subscription/billing-account").set(buyerHeaders).send({
      billingName: "Buyer Bricks Private Limited",
      billingEmail: "buyer@example.com",
      billingMobile: mobile(),
      gstin: "23ABCDE1234F1Z5",
      addressLine1: "Industrial Area",
      city: "Singrauli",
      state: "Madhya Pradesh",
      stateCode: "23",
      postalCode: "486886"
    });
    assert.equal(profile.status, 200, JSON.stringify(profile.body));

    const checkoutKey = `checkout-${randomUUID()}`;
    const checkout = await request.post("/api/v1/subscription/checkout").set(buyerHeaders).send({
      planCode: paid.plan.code,
      billingCycle: "MONTHLY",
      idempotencyKey: checkoutKey
    });
    assert.equal(checkout.status, 201, JSON.stringify(checkout.body));
    assert.equal(checkout.body.data.checkout.currency, "INR");
    assert.equal(checkout.body.data.checkout.subtotal, 2500);
    assert.equal(checkout.body.data.checkout.taxAmount, 450);
    assert.equal(checkout.body.data.checkout.totalDue, 2950);
    assert.equal(checkout.body.data.providerCheckout.amountMinor, 295000);

    const duplicateCheckout = await request.post("/api/v1/subscription/checkout").set(buyerHeaders).send({
      planCode: paid.plan.code,
      billingCycle: "MONTHLY",
      idempotencyKey: checkoutKey
    });
    assert.equal(duplicateCheckout.status, 201, JSON.stringify(duplicateCheckout.body));
    assert.equal(duplicateCheckout.body.data.checkout.id, checkout.body.data.checkout.id);

    const checkoutId = checkout.body.data.checkout.id as string;
    const providerSubscriptionId = checkout.body.data.providerCheckout.providerSubscriptionId as string;
    const providerPaymentId = `pay_stub_${checkoutId.replace(/-/g, "")}`;

    const invalid = await request.post(`/api/v1/subscription/checkout/${checkoutId}/confirm`).set(buyerHeaders).send({
      providerSubscriptionId,
      providerPaymentId,
      providerSignature: "invalid-signature"
    });
    assert.equal(invalid.status, 400, JSON.stringify(invalid.body));
    assert.equal(invalid.body.errorCode, "BILLING_SIGNATURE_INVALID");

    const confirmed = await request.post(`/api/v1/subscription/checkout/${checkoutId}/confirm`).set(buyerHeaders).send({
      providerSubscriptionId,
      providerPaymentId,
      providerSignature: "stub-valid-signature"
    });
    assert.equal(confirmed.status, 200, JSON.stringify(confirmed.body));
    assert.equal(confirmed.body.data.checkout.status, "COMPLETED");
    assert.equal(confirmed.body.data.subscription.status, "ACTIVE");
    assert.equal(confirmed.body.data.subscription.planCode, paid.plan.code);
    assert.ok(confirmed.body.data.invoice.id);
    assert.ok(confirmed.body.data.receipt.id);

    const repeatedConfirm = await request.post(`/api/v1/subscription/checkout/${checkoutId}/confirm`).set(buyerHeaders).send({
      providerSubscriptionId,
      providerPaymentId,
      providerSignature: "stub-valid-signature"
    });
    assert.equal(repeatedConfirm.status, 200, JSON.stringify(repeatedConfirm.body));
    assert.equal(repeatedConfirm.body.data.checkout.status, "COMPLETED");

    const after = await request.get("/api/v1/subscription/me").set(buyerHeaders);
    assert.equal(after.status, 200, JSON.stringify(after.body));
    assert.equal(after.body.data.plan.code, paid.plan.code);
    assert.equal(after.body.data.effectiveStatus, "ACTIVE");

    const invoices = await request.get("/api/v1/subscription/invoices").set(buyerHeaders);
    const payments = await request.get("/api/v1/subscription/payments").set(buyerHeaders);
    assert.equal(invoices.status, 200, JSON.stringify(invoices.body));
    assert.equal(payments.status, 200, JSON.stringify(payments.body));
    assert.equal(invoices.body.data.filter((row: { checkoutSessionId: string }) => row.checkoutSessionId === checkoutId).length, 1);
    assert.equal(payments.body.data.filter((row: { checkoutSessionId: string }) => row.checkoutSessionId === checkoutId).length, 1);

    const invoice = invoices.body.data.find((row: { checkoutSessionId: string }) => row.checkoutSessionId === checkoutId);
    const payment = payments.body.data.find((row: { checkoutSessionId: string }) => row.checkoutSessionId === checkoutId);
    assert.ok(invoice?.id);
    assert.ok(payment?.receiptId);

    const invoicePdf = await request.get(`/api/v1/subscription/invoices/${invoice.id}/pdf`).set(buyerHeaders).buffer(true);
    assert.equal(invoicePdf.status, 200, String(invoicePdf.text ?? ""));
    assert.match(String(invoicePdf.headers["content-type"]), /application\/pdf/);
    assert.equal(Buffer.isBuffer(invoicePdf.body), true);
    assert.equal(invoicePdf.body.subarray(0, 8).toString("latin1"), "%PDF-1.4");

    const receiptPdf = await request.get(`/api/v1/subscription/receipts/${payment.receiptId}/pdf`).set(buyerHeaders).buffer(true);
    assert.equal(receiptPdf.status, 200, String(receiptPdf.text ?? ""));
    assert.match(String(receiptPdf.headers["content-type"]), /application\/pdf/);
    assert.equal(receiptPdf.body.subarray(0, 8).toString("latin1"), "%PDF-1.4");

    const crossTenantCheckout = await request.get(`/api/v1/subscription/checkout/${checkoutId}/status`).set(otherHeaders);
    assert.equal(crossTenantCheckout.status, 404, JSON.stringify(crossTenantCheckout.body));
    assert.equal(crossTenantCheckout.body.errorCode, "BILLING_CHECKOUT_NOT_FOUND");

    const crossTenantInvoice = await request.get(`/api/v1/subscription/invoices/${invoice.id}`).set(otherHeaders);
    assert.equal(crossTenantInvoice.status, 404, JSON.stringify(crossTenantInvoice.body));
    assert.equal(crossTenantInvoice.body.errorCode, "BILLING_INVOICE_NOT_FOUND");

    const paymentCount = await prisma.$queryRaw<Array<{ count: bigint }>>(Prisma.sql`
      SELECT COUNT(*)::bigint AS "count"
      FROM billing."BillingPayment"
      WHERE "tenantId" = ${buyerTenantId}::uuid AND "providerPaymentId" = ${providerPaymentId}
    `);
    assert.equal(Number(paymentCount[0]?.count ?? 0), 1);
  } finally {
    if (buyerTenantId) {
      const acquisitionPlan = await prisma.saasPlan.findUnique({ where: { code: TEST_TRIAL_PLAN_CODE } });
      if (acquisitionPlan) {
        const now = new Date();
        await prisma.tenantSubscription.updateMany({
          where: { tenantId: buyerTenantId },
          data: {
            planId: acquisitionPlan.id,
            status: "TRIAL",
            trialStartedAt: now,
            trialEndsAt: new Date(now.getTime() + acquisitionPlan.trialDays * 24 * 60 * 60 * 1000),
            currentPeriodStart: null,
            currentPeriodEnd: null,
            graceEndsAt: null,
            cancelAtPeriodEnd: false,
            cancelledAt: null
          }
        });
      }
      await prisma.$executeRaw(Prisma.sql`DELETE FROM billing."PaymentReceipt" WHERE "tenantId" = ${buyerTenantId}::uuid`);
      await prisma.$executeRaw(Prisma.sql`DELETE FROM billing."BillingPayment" WHERE "tenantId" = ${buyerTenantId}::uuid`);
      await prisma.$executeRaw(Prisma.sql`DELETE FROM billing."SubscriptionInvoice" WHERE "tenantId" = ${buyerTenantId}::uuid`);
      await prisma.$executeRaw(Prisma.sql`DELETE FROM billing."SubscriptionChangeRequest" WHERE "tenantId" = ${buyerTenantId}::uuid`);
      await prisma.$executeRaw(Prisma.sql`DELETE FROM billing."ProviderSubscription" WHERE "tenantId" = ${buyerTenantId}::uuid`);
      await prisma.$executeRaw(Prisma.sql`DELETE FROM billing."CheckoutSession" WHERE "tenantId" = ${buyerTenantId}::uuid`);
      await prisma.$executeRaw(Prisma.sql`DELETE FROM billing."BillingAccount" WHERE "tenantId" = ${buyerTenantId}::uuid`);
    }
    await prisma.$executeRaw(Prisma.sql`DELETE FROM billing."SaasPriceVersion" WHERE "id" = ${paid.priceVersionId}::uuid`);
    await prisma.saasPlan.deleteMany({ where: { id: paid.plan.id } });
    (config as any).BILLING_PROVIDER = oldProvider;
    (config as any).BILLING_GST_RATE_BPS = oldRate;
    (config as any).BILLING_SELLER_GSTIN = oldSellerGstin;
    (config as any).BILLING_SELLER_STATE_CODE = oldSellerStateCode;
  }
});