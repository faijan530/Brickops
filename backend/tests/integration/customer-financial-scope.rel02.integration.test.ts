import assert from "node:assert/strict";
import test from "node:test";
import { prisma } from "../../src/core/prisma/client";
import { hashPassword } from "../../src/modules/auth/utils/password";
import { randomMobile, registerTenant } from "../helpers/vendor-test.utils";

async function createManager(
  owner: Awaited<ReturnType<typeof registerTenant>>,
  plantId: string
) {
  const role = await prisma.role.findFirstOrThrow({
    where: { tenantId: owner.tenantId, name: "Manager" }
  });
  const mobile = randomMobile();
  const password = "Password@123";
  const user = await prisma.user.create({
    data: {
      tenantId: owner.tenantId,
      fullName: `REL02 Manager ${Date.now()}-${Math.random()}`,
      mobile,
      passwordHash: await hashPassword(password),
      roleId: role.id,
      status: "ACTIVE"
    }
  });
  await prisma.userPlant.create({
    data: {
      tenantId: owner.tenantId,
      userId: user.id,
      plantId,
      isActive: true
    }
  });
  const login = await owner.request
    .post("/api/v1/auth/login")
    .send({ identifier: mobile, password });
  assert.equal(login.status, 200, JSON.stringify(login.body));
  return { user, token: login.body.data.accessToken as string };
}

async function createPlant(tenantId: string, suffix: string) {
  return prisma.plant.create({
    data: {
      tenantId,
      name: `REL02 Plant ${suffix} ${Date.now()}-${Math.random()}`,
      address: "Industrial Area",
      state: "Maharashtra",
      district: "Pune",
      status: "ACTIVE"
    }
  });
}

async function createCustomerAndBrick(
  owner: Awaited<ReturnType<typeof registerTenant>>,
  plantId: string,
  suffix: string
) {
  const customer = await prisma.customer.create({
    data: {
      tenantId: owner.tenantId,
      name: `REL02 Customer ${suffix} ${Date.now()}-${Math.random()}`,
      mobile: randomMobile(),
      status: "ACTIVE"
    }
  });
  const brick = await prisma.brickSize.create({
    data: {
      tenantId: owner.tenantId,
      name: `REL02 Brick ${suffix} ${Date.now()}-${Math.random()}`,
      sizeLabel: "8 Inch",
      status: "ACTIVE"
    }
  });
  await prisma.finishedGoodsStock.create({
    data: {
      tenantId: owner.tenantId,
      plantId,
      brickSizeId: brick.id,
      availableQuantity: 1000
    }
  });
  return { customer, brick };
}

async function postSale(
  owner: Awaited<ReturnType<typeof registerTenant>>,
  plantId: string,
  customerId: string,
  brickSizeId: string,
  suffix: string
) {
  const response = await owner.request
    .post("/api/v1/sales")
    .set("Authorization", `Bearer ${owner.token}`)
    .send({
      plantId,
      customerId,
      salesDate: new Date().toISOString(),
      invoiceType: "NON_GST",
      receivedAmount: 0,
      transportCharge: 0,
      idempotencyKey: `rel02-sale-${suffix}-${Date.now()}-${Math.random()}`,
      items: [{ brickSizeId, quantity: 10, rate: 5 }]
    });
  assert.equal(response.status, 201, JSON.stringify(response.body));
}

test("integration: REL02 customer financial summary/sync follows full-account Plant authority", async () => {
  const owner = await registerTenant();
  const plantA = await createPlant(owner.tenantId, "A");
  const plantB = await createPlant(owner.tenantId, "B");

  const a = await createCustomerAndBrick(owner, plantA.id, "A");
  const b = await createCustomerAndBrick(owner, plantB.id, "B");
  const multi = await createCustomerAndBrick(owner, plantA.id, "Multi");
  const multiBrickB = await prisma.brickSize.create({
    data: {
      tenantId: owner.tenantId,
      name: `REL02 Multi B Brick ${Date.now()}`,
      sizeLabel: "9 Inch",
      status: "ACTIVE"
    }
  });
  await prisma.finishedGoodsStock.create({
    data: {
      tenantId: owner.tenantId,
      plantId: plantB.id,
      brickSizeId: multiBrickB.id,
      availableQuantity: 1000
    }
  });
  const paymentOnly = await prisma.customer.create({
    data: {
      tenantId: owner.tenantId,
      name: `REL02 Payment Only ${Date.now()}`,
      mobile: randomMobile(),
      status: "ACTIVE"
    }
  });

  await postSale(owner, plantA.id, a.customer.id, a.brick.id, "a");
  await postSale(owner, plantB.id, b.customer.id, b.brick.id, "b");
  await postSale(owner, plantA.id, multi.customer.id, multi.brick.id, "multi-a");
  await postSale(owner, plantB.id, multi.customer.id, multiBrickB.id, "multi-b");

  const advanceA = await owner.request
    .post("/api/v1/customer-payments")
    .set("Authorization", `Bearer ${owner.token}`)
    .send({
      customerId: a.customer.id,
      amount: 25,
      paymentMethod: "UPI",
      paymentDate: new Date().toISOString(),
      purpose: "ADVANCE",
      idempotencyKey: `rel02-advance-a-${Date.now()}`
    });
  assert.equal(advanceA.status, 201, JSON.stringify(advanceA.body));

  const advanceOnly = await owner.request
    .post("/api/v1/customer-payments")
    .set("Authorization", `Bearer ${owner.token}`)
    .send({
      customerId: paymentOnly.id,
      amount: 40,
      paymentMethod: "BANK_TRANSFER",
      paymentDate: new Date().toISOString(),
      purpose: "ADVANCE",
      idempotencyKey: `rel02-advance-only-${Date.now()}`
    });
  assert.equal(advanceOnly.status, 201, JSON.stringify(advanceOnly.body));

  const manager = await createManager(owner, plantA.id);

  const allowedSummary = await owner.request
    .get(`/api/v1/customer-summary/${a.customer.id}`)
    .set("Authorization", `Bearer ${manager.token}`);
  assert.equal(allowedSummary.status, 200, JSON.stringify(allowedSummary.body));
  assert.equal(Number(allowedSummary.body.data.currentOutstanding), 50);
  assert.equal(Number(allowedSummary.body.data.availableAdvance), 25);

  for (const customerId of [b.customer.id, multi.customer.id]) {
    const denied = await owner.request
      .get(`/api/v1/customer-summary/${customerId}`)
      .set("Authorization", `Bearer ${manager.token}`);
    assert.equal(denied.status, 403, JSON.stringify(denied.body));
    assert.equal(denied.body.error.code, "CUSTOMER_STATEMENT_PLANT_SCOPE_FORBIDDEN");
  }

  const paymentOnlyDenied = await owner.request
    .get(`/api/v1/customer-summary/${paymentOnly.id}`)
    .set("Authorization", `Bearer ${manager.token}`);
  assert.equal(paymentOnlyDenied.status, 403, JSON.stringify(paymentOnlyDenied.body));
  assert.equal(paymentOnlyDenied.body.error.code, "CUSTOMER_STATEMENT_SCOPE_UNVERIFIABLE");

  const list = await owner.request
    .get("/api/v1/customer-summary")
    .query({ page: 1, pageSize: 100 })
    .set("Authorization", `Bearer ${manager.token}`);
  assert.equal(list.status, 200, JSON.stringify(list.body));
  assert.deepEqual(list.body.data.rows.map((row: any) => row.customerId), [a.customer.id]);
  assert.equal(Number(list.body.data.summary.totalOutstanding), 50);

  const dashboard = await owner.request
    .get("/api/v1/customer-summary/dashboard")
    .set("Authorization", `Bearer ${manager.token}`);
  assert.equal(dashboard.status, 200, JSON.stringify(dashboard.body));
  assert.equal(Number(dashboard.body.data.totalOutstanding), 50);
  assert.equal(Number(dashboard.body.data.totalAdvance), 25);
  assert.ok(
    dashboard.body.data.latestPayments.every((row: any) => row.customerId === a.customer.id)
  );

  const sync = await owner.request
    .get("/api/v1/customer-sync")
    .set("Authorization", `Bearer ${manager.token}`);
  assert.equal(sync.status, 200, JSON.stringify(sync.body));
  const managerCustomerIds = new Set(sync.body.data.customers.map((row: any) => row.id));
  assert.ok(managerCustomerIds.has(a.customer.id));
  assert.ok(managerCustomerIds.has(b.customer.id));
  assert.ok(managerCustomerIds.has(multi.customer.id));
  assert.ok(managerCustomerIds.has(paymentOnly.id));
  assert.deepEqual(sync.body.data.summaries.map((row: any) => row.customerId), [a.customer.id]);
  assert.equal(Number(sync.body.data.summaries[0].availableAdvance), 25);
  assert.ok(sync.body.data.recentPayments.every((row: any) => row.customerId === a.customer.id));

  const ownerSync = await owner.request
    .get("/api/v1/customer-sync")
    .set("Authorization", `Bearer ${owner.token}`);
  assert.equal(ownerSync.status, 200, JSON.stringify(ownerSync.body));
  const ownerCustomerIds = new Set(ownerSync.body.data.customers.map((row: any) => row.id));
  assert.ok(ownerCustomerIds.has(a.customer.id));
  assert.ok(ownerCustomerIds.has(b.customer.id));
  assert.ok(ownerCustomerIds.has(multi.customer.id));
  assert.ok(ownerCustomerIds.has(paymentOnly.id));
});
