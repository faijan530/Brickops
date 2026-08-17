import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
import { config } from "../../src/core/config";
import { prisma } from "../../src/core/prisma/client";
import { RazorpayPaymentProvider } from "../../src/modules/billing/provider/razorpay-payment.provider";

test("P2A-03 provider publication: concurrent first use creates one Razorpay plan per BrickOps price version", async () => {
  const originalFetch = global.fetch;
  const oldMode = config.RAZORPAY_MODE;
  const oldKeyId = config.RAZORPAY_KEY_ID_TEST;
  const oldKeySecret = config.RAZORPAY_KEY_SECRET_TEST;
  const oldWebhookSecret = config.RAZORPAY_WEBHOOK_SECRET_TEST;
  (config as any).RAZORPAY_MODE = "test";
  (config as any).RAZORPAY_KEY_ID_TEST = "rzp_test_p2a03";
  (config as any).RAZORPAY_KEY_SECRET_TEST = "p2a03-test-key-secret";
  (config as any).RAZORPAY_WEBHOOK_SECRET_TEST = "p2a03-test-webhook-secret";

  const plan = await prisma.saasPlan.create({
    data: {
      code: `P2A03_PROVIDER_${Date.now()}_${Math.floor(Math.random() * 10000)}`,
      name: "Provider Publication Test",
      billingCycle: "MONTHLY",
      price: 1999,
      currency: "INR",
      trialDays: 0,
      maxPlants: 1,
      features: {},
      status: "ACTIVE",
      isPublic: true,
      sortOrder: 990
    }
  });
  const priceVersionId = randomUUID();
  await prisma.$executeRaw(Prisma.sql`
    INSERT INTO billing."SaasPriceVersion" (
      "id", "planId", "version", "billingCycle", "amount", "currency", "taxBehavior", "isDefault", "validFrom", "createdAt"
    ) VALUES (
      ${priceVersionId}::uuid, ${plan.id}::uuid, 1, 'MONTHLY'::public."SaasBillingCycle", 1999, 'INR', 'EXCLUSIVE', true,
      CURRENT_TIMESTAMP - INTERVAL '1 minute', CURRENT_TIMESTAMP
    )
  `);

  let createPlanCalls = 0;
  global.fetch = (async (input: string | URL | Request) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    if (url.endsWith("/v1/plans")) {
      createPlanCalls += 1;
      await new Promise((resolve) => setTimeout(resolve, 40));
      return new Response(JSON.stringify({ id: "plan_rzp_single_publication" }), {
        status: 200,
        headers: { "content-type": "application/json" }
      });
    }
    throw new Error(`Unexpected provider URL in test: ${url}`);
  }) as typeof fetch;

  try {
    const provider = new RazorpayPaymentProvider();
    const price = {
      priceVersionId,
      planCode: plan.code,
      planName: plan.name,
      billingCycle: "MONTHLY" as const,
      amountMinor: 199900,
      currency: "INR",
      providerPlanId: null
    };

    const results = await Promise.all([
      provider.ensurePrice(price),
      provider.ensurePrice(price),
      provider.ensurePrice(price)
    ]);

    assert.deepEqual(results, ["plan_rzp_single_publication", "plan_rzp_single_publication", "plan_rzp_single_publication"]);
    assert.equal(createPlanCalls, 1, "only one external Razorpay plan must be created for one price version");

    const rows = await prisma.$queryRaw<Array<{ provider: string | null; providerPlanId: string | null }>>(Prisma.sql`
      SELECT "provider", "providerPlanId" FROM billing."SaasPriceVersion" WHERE "id" = ${priceVersionId}::uuid
    `);
    assert.equal(rows[0]?.provider, "razorpay");
    assert.equal(rows[0]?.providerPlanId, "plan_rzp_single_publication");
  } finally {
    global.fetch = originalFetch;
    await prisma.$executeRaw(Prisma.sql`DELETE FROM billing."SaasPriceVersion" WHERE "id" = ${priceVersionId}::uuid`);
    await prisma.saasPlan.deleteMany({ where: { id: plan.id } });
    (config as any).RAZORPAY_MODE = oldMode;
    (config as any).RAZORPAY_KEY_ID_TEST = oldKeyId;
    (config as any).RAZORPAY_KEY_SECRET_TEST = oldKeySecret;
    (config as any).RAZORPAY_WEBHOOK_SECRET_TEST = oldWebhookSecret;
  }
});
