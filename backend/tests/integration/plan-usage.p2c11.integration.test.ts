import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "../../src/core/prisma/client";
import { createPlatformAdminSession, configurePlatformTestSecrets } from "../helpers/platform-admin-test.utils";
import { createVendor, registerTenant } from "../helpers/vendor-test.utils";

configurePlatformTestSecrets();
const auth = (token: string) => ({ Authorization: `Bearer ${token}` });
type RuntimeRow = { meteringEnabled: boolean; periodQuotaEnforcementEnabled: boolean; analyticsEnabled: boolean; tenantUsagePageEnabled: boolean };
type QuotaCode = "SALES_ENTRIES" | "PRODUCTION_ENTRIES";

async function runtime() {
  const rows = await prisma.$queryRaw<RuntimeRow[]>(Prisma.sql`
    SELECT "meteringEnabled", "periodQuotaEnforcementEnabled", "analyticsEnabled", "tenantUsagePageEnabled"
    FROM public."PlanUsageRuntimeConfig" WHERE "id"='GLOBAL'
  `);
  return rows[0]!;
}

async function setRuntime(value: RuntimeRow) {
  await prisma.$executeRaw(Prisma.sql`
    UPDATE public."PlanUsageRuntimeConfig"
    SET "meteringEnabled"=${value.meteringEnabled},
        "periodQuotaEnforcementEnabled"=${value.periodQuotaEnforcementEnabled},
        "analyticsEnabled"=${value.analyticsEnabled},
        "tenantUsagePageEnabled"=${value.tenantUsagePageEnabled},
        "updatedAt"=CURRENT_TIMESTAMP
    WHERE "id"='GLOBAL'
  `);
}

async function attachDedicatedPlan(tenantId: string, features: Record<string, boolean>) {
  const subscription = await prisma.tenantSubscription.findUniqueOrThrow({ where: { tenantId } });
  const suffix = `${Date.now()}${Math.floor(Math.random() * 1_000_000)}`;
  const plan = await prisma.saasPlan.create({
    data: {
      code: `P2C11_${suffix}`,
      name: `P2C-11 Test ${suffix}`,
      billingCycle: "MONTHLY",
      price: 1,
      currency: "INR",
      trialDays: 0,
      maxPlants: null,
      maxUsers: null,
      features,
      isPublic: false,
      sortOrder: 99999
    }
  });
  await prisma.tenantSubscription.update({ where: { tenantId }, data: { planId: plan.id } });
  return {
    plan,
    originalPlanId: subscription.planId,
    cleanup: async () => {
      await prisma.tenantSubscription.update({ where: { tenantId }, data: { planId: subscription.planId } });
      await prisma.$executeRaw(Prisma.sql`DELETE FROM public."SaasPlanQuota" WHERE "planId"=${plan.id}::uuid`);
      await prisma.saasPlan.delete({ where: { id: plan.id } });
    }
  };
}

async function setQuota(planId: string, quotaCode: QuotaCode, limitValue: number | null) {
  const production = quotaCode === "PRODUCTION_ENTRIES";
  await prisma.$executeRaw(Prisma.sql`
    INSERT INTO public."SaasPlanQuota" (
      "id", "planId", "quotaCode", "measurementType", "limitValue", "resetPolicy", "enforcementEnabled", "publicVisible", "sortOrder", "createdAt", "updatedAt"
    ) VALUES (
      md5(${planId} || ':' || ${quotaCode})::uuid,
      ${planId}::uuid, ${quotaCode}, 'PERIOD_COUNT', ${limitValue}, 'CALENDAR_MONTH', true, true, ${production ? 40 : 30}, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
    )
    ON CONFLICT ("planId", "quotaCode") DO UPDATE SET
      "limitValue"=EXCLUDED."limitValue", "measurementType"='PERIOD_COUNT', "resetPolicy"='CALENDAR_MONTH',
      "enforcementEnabled"=true, "publicVisible"=true, "updatedAt"=CURRENT_TIMESTAMP
  `);
}

async function meterCount(tenantId: string, quotaCode: QuotaCode) {
  const rows = await prisma.$queryRaw<Array<{ count: bigint }>>(Prisma.sql`
    SELECT COUNT(*)::bigint AS count FROM public."TenantQuotaConsumption"
    WHERE "tenantId"=${tenantId}::uuid AND "quotaCode"=${quotaCode}
  `);
  return Number(rows[0]?.count ?? 0n);
}

async function setupSales(tenantId: string, userId: string, stock = 100) {
  const plant = await prisma.plant.create({ data: { tenantId, name: `P2C Sales Plant ${Date.now()}-${Math.random()}`, address: "A", state: "MP", district: "Rewa", status: "ACTIVE" } });
  await prisma.userPlant.create({ data: { tenantId, userId, plantId: plant.id, isActive: true } });
  const brick = await prisma.brickSize.create({ data: { tenantId, name: `P2C Brick ${Date.now()}-${Math.random()}`, sizeLabel: "4x8", status: "ACTIVE" } });
  const customerA = await prisma.customer.create({ data: { tenantId, name: `P2C Customer A ${Date.now()}-${Math.random()}`, status: "ACTIVE" } });
  const customerB = await prisma.customer.create({ data: { tenantId, name: `P2C Customer B ${Date.now()}-${Math.random()}`, status: "ACTIVE" } });
  await prisma.finishedGoodsStock.create({ data: { tenantId, plantId: plant.id, brickSizeId: brick.id, availableQuantity: stock } });
  return { plant, brick, customerA, customerB };
}

function salePayload(ctx: Awaited<ReturnType<typeof setupSales>>, customerId: string, idempotencyKey: string, quantity = 5) {
  return {
    plantId: ctx.plant.id,
    customerId,
    salesDate: new Date().toISOString(),
    invoiceType: "NON_GST",
    receivedAmount: 0,
    transportCharge: 0,
    useAdvance: false,
    idempotencyKey,
    items: [{ brickSizeId: ctx.brick.id, quantity, rate: 10 }]
  };
}

test("P2C-11: shadow metering records Sales once per source, ignores idempotent replay, and cancellation does not refund quota", async () => {
  const tenant = await registerTenant();
  const savedRuntime = await runtime();
  const attached = await attachDedicatedPlan(tenant.tenantId, { SALES_BILLING: true });
  try {
    await setQuota(attached.plan.id, "SALES_ENTRIES", 1);
    await setRuntime({ ...savedRuntime, meteringEnabled: true, periodQuotaEnforcementEnabled: false });
    const ctx = await setupSales(tenant.tenantId, tenant.userId);
    const key = `p2c-shadow-${randomUUID()}`;
    const payload = salePayload(ctx, ctx.customerA.id, key);

    const first = await tenant.request.post("/api/v1/sales").set(auth(tenant.token)).send(payload);
    const replay = await tenant.request.post("/api/v1/sales").set(auth(tenant.token)).send(payload);
    assert.equal(first.status, 201, JSON.stringify(first.body));
    assert.equal(replay.status, 200, JSON.stringify(replay.body));
    assert.equal(await meterCount(tenant.tenantId, "SALES_ENTRIES"), 1);

    const cancelled = await tenant.request.post(`/api/v1/sales/${first.body.data.id}/cancel`).set(auth(tenant.token)).send({ idempotencyKey: randomUUID() });
    assert.equal(cancelled.status, 200, JSON.stringify(cancelled.body));
    assert.equal(await meterCount(tenant.tenantId, "SALES_ENTRIES"), 1, "cancellation must not restore commercial quota");

    const second = await tenant.request.post("/api/v1/sales").set(auth(tenant.token)).send(salePayload(ctx, ctx.customerB.id, `p2c-shadow-2-${randomUUID()}`));
    assert.equal(second.status, 201, JSON.stringify(second.body));
    assert.equal(await meterCount(tenant.tenantId, "SALES_ENTRIES"), 2, "shadow mode records over-limit usage without blocking");

    const usage = await tenant.request.get("/api/v1/subscription/me/usage").set(auth(tenant.token));
    assert.equal(usage.status, 200, JSON.stringify(usage.body));
    const salesQuota = usage.body.data.quotas.find((row: { code: string }) => row.code === "SALES_ENTRIES");
    assert.ok(salesQuota);
    assert.equal(salesQuota.used, 2);
    assert.equal(salesQuota.limit, 1);
    assert.equal(salesQuota.state, "REACHED");
  } finally {
    await setRuntime(savedRuntime);
    await attached.cleanup();
  }
});

test("P2C-11: BLOCK mode serializes concurrent last-unit Sales so only one business transaction commits", async () => {
  const tenant = await registerTenant();
  const savedRuntime = await runtime();
  const attached = await attachDedicatedPlan(tenant.tenantId, { SALES_BILLING: true });
  try {
    await setQuota(attached.plan.id, "SALES_ENTRIES", 1);
    await setRuntime({ ...savedRuntime, meteringEnabled: true, periodQuotaEnforcementEnabled: true });
    const ctx = await setupSales(tenant.tenantId, tenant.userId, 100);
    const keyA = `p2c-race-a-${randomUUID()}`;
    const keyB = `p2c-race-b-${randomUUID()}`;

    const [a, b] = await Promise.all([
      tenant.request.post("/api/v1/sales").set(auth(tenant.token)).send(salePayload(ctx, ctx.customerA.id, keyA)),
      tenant.request.post("/api/v1/sales").set(auth(tenant.token)).send(salePayload(ctx, ctx.customerB.id, keyB))
    ]);
    assert.deepEqual([a.status, b.status].sort((x, y) => x - y), [201, 403], `${JSON.stringify(a.body)}\n${JSON.stringify(b.body)}`);
    const rejected = a.status === 403 ? a : b;
    assert.equal(rejected.body.errorCode ?? rejected.body.error?.code, "PLAN_QUOTA_EXCEEDED");

    const sales = await prisma.sale.count({ where: { tenantId: tenant.tenantId, idempotencyKey: { in: [keyA, keyB] } } });
    assert.equal(sales, 1);
    assert.equal(await meterCount(tenant.tenantId, "SALES_ENTRIES"), 1);
  } finally {
    await setRuntime(savedRuntime);
    await attached.cleanup();
  }
});

test("P2C-11: a later Sales transaction failure rolls back the BEFORE INSERT meter row", async () => {
  const tenant = await registerTenant();
  const savedRuntime = await runtime();
  const attached = await attachDedicatedPlan(tenant.tenantId, { SALES_BILLING: true });
  try {
    await setQuota(attached.plan.id, "SALES_ENTRIES", 100);
    await setRuntime({ ...savedRuntime, meteringEnabled: true, periodQuotaEnforcementEnabled: false });
    const ctx = await setupSales(tenant.tenantId, tenant.userId, 1);
    const before = await meterCount(tenant.tenantId, "SALES_ENTRIES");
    const key = `p2c-rollback-${randomUUID()}`;
    const failed = await tenant.request.post("/api/v1/sales").set(auth(tenant.token)).send(salePayload(ctx, ctx.customerA.id, key, 5));
    assert.equal(failed.status, 400, JSON.stringify(failed.body));
    assert.equal(failed.body.errorCode ?? failed.body.error?.code, "INSUFFICIENT_FINISHED_STOCK");
    assert.equal(await prisma.sale.count({ where: { tenantId: tenant.tenantId, idempotencyKey: key } }), 0);
    assert.equal(await meterCount(tenant.tenantId, "SALES_ENTRIES"), before, "failed business transaction must not leave phantom usage");
  } finally {
    await setRuntime(savedRuntime);
    await attached.cleanup();
  }
});

test("P2C-11: direct Material Sale is metered by the Sales quota and keeps the source immutable", async () => {
  const tenant = await registerTenant();
  const savedRuntime = await runtime();
  const attached = await attachDedicatedPlan(tenant.tenantId, { SALES_BILLING: true, MATERIAL_RESALE: true, MATERIAL_PURCHASE: true, INVENTORY: true });
  try {
    await setQuota(attached.plan.id, "SALES_ENTRIES", 10);
    await setRuntime({ ...savedRuntime, meteringEnabled: true, periodQuotaEnforcementEnabled: false });
    const vendorRes = await createVendor(tenant.token, { name: `P2C Vendor ${Date.now()}-${Math.random()}` });
    assert.equal(vendorRes.status, 201, JSON.stringify(vendorRes.body));
    const plant = await prisma.plant.create({ data: { tenantId: tenant.tenantId, name: `P2C Material Plant ${Date.now()}-${Math.random()}`, address: "A", state: "MP", district: "Singrauli", status: "ACTIVE" } });
    await prisma.userPlant.create({ data: { tenantId: tenant.tenantId, userId: tenant.userId, plantId: plant.id, isActive: true } });
    const unit = await prisma.unit.create({ data: { tenantId: tenant.tenantId, name: `Bag ${Date.now()}-${Math.random()}`, code: `P2C${Math.floor(Math.random() * 999999)}`, status: "ACTIVE" } });
    const material = await prisma.materialType.create({ data: { tenantId: tenant.tenantId, name: `Cement ${Date.now()}-${Math.random()}`, unitId: unit.id, status: "ACTIVE" } });
    const customer = await prisma.customer.create({ data: { tenantId: tenant.tenantId, name: `P2C Material Customer ${Date.now()}-${Math.random()}`, status: "ACTIVE" } });
    const purchase = await tenant.request.post("/api/v1/material-purchases").set(auth(tenant.token)).send({
      plantId: plant.id, vendorId: vendorRes.body.data.id, materialId: material.id, quantity: 10, rate: 100,
      transportCost: 0, paymentStatus: "DUE", paidAmount: 0, purchaseDate: new Date().toISOString(), idempotencyKey: randomUUID()
    });
    assert.equal(purchase.status, 201, JSON.stringify(purchase.body));
    const config = await tenant.request.patch(`/api/v1/sales/materials/${material.id}/config`).set(auth(tenant.token)).send({ isSellable: true, defaultSaleRate: 140 });
    assert.equal(config.status, 200, JSON.stringify(config.body));

    const sale = await tenant.request.post("/api/v1/sales").set(auth(tenant.token)).send({
      plantId: plant.id, customerId: customer.id, salesDate: new Date().toISOString(), invoiceType: "NON_GST",
      receivedAmount: 0, transportCharge: 0, useAdvance: false, idempotencyKey: randomUUID(),
      items: [{ itemType: "MATERIAL", materialId: material.id, quantity: 2, rate: 140 }]
    });
    assert.equal(sale.status, 201, JSON.stringify(sale.body));
    const materialRows = await prisma.$queryRaw<Array<{ count: bigint }>>(Prisma.sql`SELECT COUNT(*)::bigint AS count FROM public."SaleMaterialItem" WHERE "saleId"=${sale.body.data.id}::uuid`);
    assert.equal(Number(materialRows[0]?.count ?? 0n), 1);
    const meterRows = await prisma.$queryRaw<Array<{ sourceId: string; units: number }>>(Prisma.sql`
      SELECT "sourceId", "units" FROM public."TenantQuotaConsumption"
      WHERE "tenantId"=${tenant.tenantId}::uuid AND "quotaCode"='SALES_ENTRIES' AND "sourceId"=${sale.body.data.id}::uuid
    `);
    assert.equal(meterRows.length, 1);
    assert.equal(meterRows[0].units, 1);
  } finally {
    await setRuntime(savedRuntime);
    await attached.cleanup();
  }
});

test("P2C-11: Production creation is metered once and a duplicate idempotent source failure cannot create phantom usage", async () => {
  const tenant = await registerTenant();
  const savedRuntime = await runtime();
  const attached = await attachDedicatedPlan(tenant.tenantId, { PRODUCTION: true });
  try {
    await setQuota(attached.plan.id, "PRODUCTION_ENTRIES", 10);
    await setRuntime({ ...savedRuntime, meteringEnabled: true, periodQuotaEnforcementEnabled: false });
    const plant = await prisma.plant.create({ data: { tenantId: tenant.tenantId, name: `P2C Prod Plant ${Date.now()}-${Math.random()}`, address: "A", state: "MP", district: "Rewa", status: "ACTIVE" } });
    const brick = await prisma.brickSize.create({ data: { tenantId: tenant.tenantId, name: `P2C Prod Brick ${Date.now()}-${Math.random()}`, sizeLabel: "4x8", status: "ACTIVE" } });
    const idempotencyKey = `p2c-prod-${randomUUID()}`;
    const production = await prisma.production.create({
      data: { tenantId: tenant.tenantId, plantId: plant.id, brickSizeId: brick.id, productionDate: new Date(), quantityProduced: 100, idempotencyKey, createdBy: tenant.userId }
    });
    assert.equal(await meterCount(tenant.tenantId, "PRODUCTION_ENTRIES"), 1);
    const rows = await prisma.$queryRaw<Array<{ sourceId: string }>>(Prisma.sql`
      SELECT "sourceId" FROM public."TenantQuotaConsumption"
      WHERE "tenantId"=${tenant.tenantId}::uuid AND "quotaCode"='PRODUCTION_ENTRIES' AND "sourceId"=${production.id}::uuid
    `);
    assert.equal(rows.length, 1);

    await assert.rejects(() => prisma.production.create({
      data: { tenantId: tenant.tenantId, plantId: plant.id, brickSizeId: brick.id, productionDate: new Date(), quantityProduced: 100, idempotencyKey, createdBy: tenant.userId }
    }));
    assert.equal(await meterCount(tenant.tenantId, "PRODUCTION_ENTRIES"), 1, "failed duplicate Production insert must roll back its trigger-side meter row");
  } finally {
    await setRuntime(savedRuntime);
    await attached.cleanup();
  }
});

test("P2C-11: India calendar-month quota period rolls exactly at midnight IST", async () => {
  const rows = await prisma.$queryRaw<Array<{ beforeStart: Date; beforeEnd: Date; afterStart: Date; afterEnd: Date }>>(Prisma.sql`
    SELECT b."periodStart" AS "beforeStart", b."periodEnd" AS "beforeEnd", a."periodStart" AS "afterStart", a."periodEnd" AS "afterEnd"
    FROM public."brickops_current_quota_period"('CALENDAR_MONTH', '2026-08-31T18:29:59Z'::timestamptz) b,
         public."brickops_current_quota_period"('CALENDAR_MONTH', '2026-08-31T18:30:00Z'::timestamptz) a
  `);
  assert.equal(rows[0].beforeStart.toISOString(), "2026-07-31T18:30:00.000Z");
  assert.equal(rows[0].beforeEnd.toISOString(), "2026-08-31T18:30:00.000Z");
  assert.equal(rows[0].afterStart.toISOString(), "2026-08-31T18:30:00.000Z");
  assert.equal(rows[0].afterEnd.toISOString(), "2026-09-30T18:30:00.000Z");
});

test("P2C-11: plan policy is Support-read/Super-write, validates reasons, requires subscriber impact confirmation, and audits changes", async () => {
  const superAdmin = await createPlatformAdminSession("SUPER_ADMIN");
  const support = await createPlatformAdminSession("SUPPORT_ADMIN");
  const tenant = await registerTenant();
  const attached = await attachDedicatedPlan(tenant.tenantId, { SALES_BILLING: true, PRODUCTION: true });
  try {
    const supportRead = await support.request.get(`/api/v1/platform-admin/plans/${attached.plan.id}/entitlements`).set(auth(support.token));
    assert.equal(supportRead.status, 200, JSON.stringify(supportRead.body));

    const supportWrite = await support.request.put(`/api/v1/platform-admin/plans/${attached.plan.id}/entitlements`).set(auth(support.token)).send({
      features: { SALES_BILLING: true }, reason: "Support must not write", confirmActiveSubscribers: true
    });
    assert.equal(supportWrite.status, 403, JSON.stringify(supportWrite.body));

    const noReason = await superAdmin.request.put(`/api/v1/platform-admin/plans/${attached.plan.id}/entitlements`).set(auth(superAdmin.token)).send({
      features: { SALES_BILLING: true }, confirmActiveSubscribers: true
    });
    assert.equal(noReason.status, 422, JSON.stringify(noReason.body));

    const unconfirmed = await superAdmin.request.put(`/api/v1/platform-admin/plans/${attached.plan.id}/entitlements`).set(auth(superAdmin.token)).send({
      features: { SALES_BILLING: true, PRODUCTION: true }, reason: "Canonical P2C policy test", confirmActiveSubscribers: false
    });
    assert.equal(unconfirmed.status, 409, JSON.stringify(unconfirmed.body));
    assert.equal(unconfirmed.body.errorCode ?? unconfirmed.body.error?.code, "PLAN_CHANGE_CONFIRMATION_REQUIRED");

    const confirmed = await superAdmin.request.put(`/api/v1/platform-admin/plans/${attached.plan.id}/entitlements`).set(auth(superAdmin.token)).send({
      features: { SALES_BILLING: true, PRODUCTION: true }, reason: "Canonical P2C policy test", confirmActiveSubscribers: true
    });
    assert.equal(confirmed.status, 200, JSON.stringify(confirmed.body));
    const audit = await prisma.platformAdminAuditLog.findFirst({ where: { platformAdminId: superAdmin.admin.id, action: "SAAS_PLAN_ENTITLEMENTS_UPDATED", entityId: attached.plan.id }, orderBy: { createdAt: "desc" } });
    assert.ok(audit);
    assert.equal(audit.reason, "Canonical P2C policy test");
  } finally {
    await attached.cleanup();
  }
});
