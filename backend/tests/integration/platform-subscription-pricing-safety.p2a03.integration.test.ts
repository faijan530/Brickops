import test from "node:test";
import assert from "node:assert/strict";
import { createPlatformAdminSession, createSaasPlanViaApi, configurePlatformTestSecrets } from "../helpers/platform-admin-test.utils";
import { registerTenant } from "../helpers/vendor-test.utils";
import { prisma } from "../../src/core/prisma/client";

configurePlatformTestSecrets();
const auth = (token: string) => ({ Authorization: `Bearer ${token}` });
const eventKey = (prefix: string) => `${prefix}-${Date.now()}-${Math.floor(Math.random() * 1_000_000)}`;

test("P2A-03 pricing safety: exceptional admin activation never guesses between monthly and yearly prices", async () => {
  const tenant = await registerTenant();
  const admin = await createPlatformAdminSession();
  const plan = await createSaasPlanViaApi(admin.token, { billingCycle: "MONTHLY", price: 1499 });

  const yearly = await admin.request
    .post(`/api/v1/platform-admin/plans/${plan.id}/prices`)
    .set(auth(admin.token))
    .send({ billingCycle: "YEARLY", amount: 14990, currency: "INR", reason: "Add annual price for ambiguity safety test" });
  assert.equal(yearly.status, 201, JSON.stringify(yearly.body));

  await prisma.tenantSubscription.update({
    where: { tenantId: tenant.tenantId },
    data: {
      status: "EXPIRED",
      currentPeriodEnd: new Date(Date.now() - 60_000),
      graceEndsAt: null,
      cancelAtPeriodEnd: false
    }
  });

  const activation = await admin.request
    .post(`/api/v1/platform-admin/tenants/${tenant.tenantId}/subscription/activate`)
    .set(auth(admin.token))
    .send({
      planId: plan.id,
      reason: "Exceptional activation must not guess billing cycle",
      idempotencyKey: eventKey("ambiguous-activation")
    });

  assert.equal(activation.status, 409, JSON.stringify(activation.body));
  assert.equal(activation.body.error.code, "SUBSCRIPTION_SELF_SERVE_REQUIRED");
  assert.match(activation.body.error.userMessage, /self-serve checkout|plan-change/i);

  const subscription = await prisma.tenantSubscription.findUniqueOrThrow({ where: { tenantId: tenant.tenantId } });
  assert.equal(subscription.status, "EXPIRED", "rejected exceptional activation must not mutate tenant subscription state");
});
