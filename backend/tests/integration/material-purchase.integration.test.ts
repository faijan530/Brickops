import test from "node:test";
import assert from "node:assert/strict";
import { prisma } from "../../src/core/prisma/client";
import { signAccessToken } from "../../src/modules/auth/utils/jwt";
import { registerTenant, createVendor } from "../helpers/vendor-test.utils";

async function setupMaterialContext(tenantId: string, userId: string, request?: any, token?: string) {
  const plant = await prisma.plant.create({
    data: {
      tenantId,
      name: `Plant ${Date.now()}-${Math.random()}`,
      address: "A",
      state: "MP",
      district: "Rewa",
      status: "ACTIVE"
    }
  });

  const unit = await prisma.unit.create({
    data: { tenantId, name: `Bag ${Date.now()}`, code: `BG${Math.floor(Math.random() * 9999)}`, status: "ACTIVE" }
  });

  const material = await prisma.materialType.create({
    data: { tenantId, name: `Cement ${Date.now()}`, unitId: unit.id, status: "ACTIVE" }
  });

  await prisma.userPlant.create({ data: { tenantId, userId, plantId: plant.id, isActive: true } });

  let cashierId: string | undefined;
  if (request && token) {
    const cashierRes = await request.post("/api/v1/cashiers")
      .set("Authorization", `Bearer ${token}`)
      .send({
        userId,
        plantId: plant.id,
        openingBalance: 5000,
        isActive: true
      });
    cashierId = cashierRes.body.data.id;
  }

  return { plant, unit, material, cashierId };
}

test("integration: material purchase full-paid updates stock, ledgers, and summary balances", async () => {
  const { request, token, tenantId, userId } = await registerTenant();
  const vendorResp = await createVendor(token, { name: `MP Vendor ${Date.now()}` });
  assert.equal(vendorResp.status, 201);
  const vendorId = vendorResp.body.data.id as string;

  const { plant, material, cashierId } = await setupMaterialContext(tenantId, userId, request, token);

  const payload = {
    plantId: plant.id,
    vendorId,
    materialId: material.id,
    quantity: 10,
    rate: 100,
    transportCost: 50,
    paymentStatus: "PAID",
    paidAmount: 1050,
    paymentMethod: "CASH",
    purchaseDate: new Date().toISOString(),
    idempotencyKey: `mp-full-${Date.now()}`,
    cashierId
  };

  const res = await request.post("/api/v1/material-purchases").set("Authorization", `Bearer ${token}`).send(payload);
  assert.equal(res.status, 201);

  const purchase = await prisma.materialPurchase.findFirstOrThrow({ where: { tenantId, id: res.body.data.id } });
  assert.equal(String(purchase.materialAmount), "1000");
  assert.equal(String(purchase.totalAmount), "1050");
  assert.equal(String(purchase.dueAmount), "0");

  const stock = await prisma.materialStock.findUniqueOrThrow({ where: { tenantId_plantId_materialId: { tenantId, plantId: plant.id, materialId: material.id } } });
  assert.equal(String(stock.currentQuantity), "10");

  const stockLedger = await prisma.materialStockLedger.findMany({ where: { tenantId, plantId: plant.id, materialId: material.id }, orderBy: { createdAt: "asc" } });
  assert.ok(stockLedger.length >= 1);
  assert.equal(stockLedger[0].ledgerType, "PURCHASE_IN");

  const ledger = await prisma.vendorLedger.findMany({ where: { tenantId, vendorId }, orderBy: [{ createdAt: "asc" }] });
  assert.equal(ledger.length, 2);
  assert.equal(ledger[0].entryType, "PURCHASE");
  assert.equal(String(ledger[0].balanceAfter), "1050");
  assert.equal(ledger[1].entryType, "PAYMENT");
  assert.equal(String(ledger[1].balanceAfter), "0");

  const summary = await prisma.vendorAccountSummary.findFirstOrThrow({ where: { tenantId, vendorId } });
  assert.equal(String(summary.totalPurchase), "1050");
  assert.equal(String(summary.totalPaid), "1050");
  assert.equal(String(summary.currentOutstanding), "0");

  const purchaseDetails = await request.get(`/api/v1/material-purchases/${res.body.data.id}`).set("Authorization", `Bearer ${token}`);
  assert.equal(purchaseDetails.status, 200);
  assert.equal(purchaseDetails.body.data.paymentMethod, "CASH");
  assert.ok(purchaseDetails.body.data.createdByUser?.id);
});

test("integration: material purchase partial and due status semantics are enforced", async () => {
  const { request, token, tenantId, userId } = await registerTenant();
  const vendorResp = await createVendor(token, { name: `MP Vendor 2 ${Date.now()}` });
  assert.equal(vendorResp.status, 201);
  const vendorId = vendorResp.body.data.id as string;
  const { plant, material, cashierId } = await setupMaterialContext(tenantId, userId, request, token);

  const partial = await request.post("/api/v1/material-purchases").set("Authorization", `Bearer ${token}`).send({
    plantId: plant.id,
    vendorId,
    materialId: material.id,
    quantity: 5,
    rate: 100,
    paymentStatus: "PARTIAL",
    paidAmount: 100,
    paymentMethod: "UPI",
    purchaseDate: new Date().toISOString(),
    idempotencyKey: `mp-partial-${Date.now()}`,
    cashierId
  });
  assert.equal(partial.status, 201);

  const due = await request.post("/api/v1/material-purchases").set("Authorization", `Bearer ${token}`).send({
    plantId: plant.id,
    vendorId,
    materialId: material.id,
    quantity: 2,
    rate: 100,
    paymentStatus: "DUE",
    paidAmount: 0,
    purchaseDate: new Date().toISOString(),
    idempotencyKey: `mp-due-${Date.now()}`
  });
  assert.equal(due.status, 201);

  const invalidDue = await request.post("/api/v1/material-purchases").set("Authorization", `Bearer ${token}`).send({
    plantId: plant.id,
    vendorId,
    materialId: material.id,
    quantity: 1,
    rate: 100,
    paymentStatus: "DUE",
    paidAmount: 1,
    purchaseDate: new Date().toISOString(),
    idempotencyKey: `mp-due-invalid-${Date.now()}`
  });
  assert.equal(invalidDue.status, 422);

  const invalidDueWithPaymentFields = await request.post("/api/v1/material-purchases").set("Authorization", `Bearer ${token}`).send({
    plantId: plant.id,
    vendorId,
    materialId: material.id,
    quantity: 1,
    rate: 100,
    paymentStatus: "DUE",
    paidAmount: 0,
    paymentDate: new Date().toISOString(),
    paymentNotes: "should-fail",
    purchaseDate: new Date().toISOString(),
    idempotencyKey: `mp-due-invalid-meta-${Date.now()}`
  });
  assert.equal(invalidDueWithPaymentFields.status, 422);
});

test("integration: material purchase idempotency and plant authorization", async () => {
  const { request, token, tenantId, userId } = await registerTenant();
  const vendorResp = await createVendor(token, { name: `MP Vendor 3 ${Date.now()}` });
  assert.equal(vendorResp.status, 201);
  const vendorId = vendorResp.body.data.id as string;

  const allowed = await prisma.plant.create({ data: { tenantId, name: `Allowed ${Date.now()}`, address: "A", state: "MP", district: "Rewa", status: "ACTIVE" } });
  const denied = await prisma.plant.create({ data: { tenantId, name: `Denied ${Date.now()}`, address: "A", state: "MP", district: "Rewa", status: "ACTIVE" } });

  const managerRole = await prisma.role.findFirstOrThrow({ where: { tenantId, name: "Manager" } });
  const manager = await prisma.user.create({
    data: {
      tenantId,
      fullName: "MP Plant Manager",
      mobile: `8${Math.floor(100000000 + Math.random() * 900000000)}`,
      passwordHash: "not-used",
      roleId: managerRole.id,
      status: "ACTIVE"
    }
  });
  await prisma.userPlant.create({ data: { tenantId, userId: manager.id, plantId: allowed.id, isActive: true } });
  const managerSession = await prisma.session.create({
    data: {
      tenantId,
      userId: manager.id,
      refreshTokenId: `mgr-mp-${Date.now()}`,
      status: "ACTIVE",
      expiresAt: new Date(Date.now() + 60 * 60 * 1000)
    }
  });
  const managerToken = signAccessToken({
    sub: manager.id,
    tenantId,
    roleId: managerRole.id,
    roleName: "Manager",
    sessionId: managerSession.id
  });

  const unit = await prisma.unit.create({ data: { tenantId, name: `Ton ${Date.now()}`, code: `TN${Math.floor(Math.random() * 9999)}`, status: "ACTIVE" } });
  const material = await prisma.materialType.create({ data: { tenantId, name: `Sand ${Date.now()}`, unitId: unit.id, status: "ACTIVE" } });

  const key = `mp-idem-${Date.now()}`;
  const body = { plantId: allowed.id, vendorId, materialId: material.id, quantity: 1, rate: 100, paymentStatus: "DUE", paidAmount: 0, purchaseDate: new Date().toISOString(), idempotencyKey: key };
  const first = await request.post("/api/v1/material-purchases").set("Authorization", `Bearer ${managerToken}`).send(body);
  const second = await request.post("/api/v1/material-purchases").set("Authorization", `Bearer ${managerToken}`).send(body);
  assert.equal(first.status, 201);
  assert.equal(second.status, 200);

  const persisted = await prisma.materialPurchase.findMany({ where: { tenantId, idempotencyKey: key } });
  assert.equal(persisted.length, 1);

  const unauthorized = await request.post("/api/v1/material-purchases").set("Authorization", `Bearer ${managerToken}`).send({ ...body, idempotencyKey: `${key}-x`, plantId: denied.id });
  assert.equal(unauthorized.status, 403);
});

test("integration: material purchase requires idempotency key", async () => {
  const { request, token, tenantId, userId } = await registerTenant();
  const vendorResp = await createVendor(token, { name: `MP Vendor 5 ${Date.now()}` });
  assert.equal(vendorResp.status, 201);
  const vendorId = vendorResp.body.data.id as string;
  const { plant, material } = await setupMaterialContext(tenantId, userId);

  const noKey = await request.post("/api/v1/material-purchases").set("Authorization", `Bearer ${token}`).send({
    plantId: plant.id,
    vendorId,
    materialId: material.id,
    quantity: 1,
    rate: 100,
    paymentStatus: "DUE",
    paidAmount: 0,
    purchaseDate: new Date().toISOString()
  });
  assert.equal(noKey.status, 422);
});

test("integration: material purchase list/get respect plant membership", async () => {
  const { request, token, tenantId, userId } = await registerTenant();
  const vendorResp = await createVendor(token, { name: `MP Vendor 6 ${Date.now()}` });
  assert.equal(vendorResp.status, 201);
  const vendorId = vendorResp.body.data.id as string;

  const allowed = await prisma.plant.create({ data: { tenantId, name: `Allowed L ${Date.now()}`, address: "A", state: "MP", district: "Rewa", status: "ACTIVE" } });
  const denied = await prisma.plant.create({ data: { tenantId, name: `Denied L ${Date.now()}`, address: "A", state: "MP", district: "Rewa", status: "ACTIVE" } });

  const managerRole = await prisma.role.findFirstOrThrow({ where: { tenantId, name: "Manager" } });
  const manager = await prisma.user.create({
    data: {
      tenantId,
      fullName: "MP List Plant Manager",
      mobile: `8${Math.floor(100000000 + Math.random() * 900000000)}`,
      passwordHash: "not-used",
      roleId: managerRole.id,
      status: "ACTIVE"
    }
  });
  await prisma.userPlant.create({ data: { tenantId, userId: manager.id, plantId: allowed.id, isActive: true } });
  const managerSession = await prisma.session.create({
    data: {
      tenantId,
      userId: manager.id,
      refreshTokenId: `mgr-mpl-${Date.now()}`,
      status: "ACTIVE",
      expiresAt: new Date(Date.now() + 60 * 60 * 1000)
    }
  });
  const managerToken = signAccessToken({
    sub: manager.id,
    tenantId,
    roleId: managerRole.id,
    roleName: "Manager",
    sessionId: managerSession.id
  });

  const unit = await prisma.unit.create({ data: { tenantId, name: `Unit L ${Date.now()}`, code: `UL${Math.floor(Math.random() * 9999)}`, status: "ACTIVE" } });
  const material = await prisma.materialType.create({ data: { tenantId, name: `Material L ${Date.now()}`, unitId: unit.id, status: "ACTIVE" } });

  const deniedPurchase = await prisma.materialPurchase.create({
    data: {
      tenantId,
      plantId: denied.id,
      vendorId,
      materialId: material.id,
      unitId: unit.id,
      quantity: 1,
      rate: 100,
      materialAmount: 100,
      transportCost: 0,
      totalAmount: 100,
      paymentStatus: "DUE",
      paidAmount: 0,
      dueAmount: 100,
      purchaseDate: new Date(),
      createdBy: userId,
      idempotencyKey: `seed-denied-${Date.now()}`
    }
  });

  const listDeniedPlant = await request.get(`/api/v1/material-purchases?plantId=${denied.id}`).set("Authorization", `Bearer ${managerToken}`);
  assert.equal(listDeniedPlant.status, 403);

  const listAll = await request.get("/api/v1/material-purchases?page=1&pageSize=50").set("Authorization", `Bearer ${managerToken}`);
  assert.equal(listAll.status, 200);
  assert.ok(listAll.body.data.every((row: { plantId: string }) => row.plantId === allowed.id));

  const getDeniedPurchase = await request.get(`/api/v1/material-purchases/${deniedPurchase.id}`).set("Authorization", `Bearer ${managerToken}`);
  assert.equal(getDeniedPurchase.status, 403);
});


test("integration: concurrent material purchases keep stock and outstanding consistent", async () => {
  const { request, token, tenantId, userId } = await registerTenant();
  const vendorResp = await createVendor(token, { name: `MP Vendor 4 ${Date.now()}` });
  assert.equal(vendorResp.status, 201);
  const vendorId = vendorResp.body.data.id as string;
  const { plant, material } = await setupMaterialContext(tenantId, userId);

  const calls = Array.from({ length: 5 }).map((_, i) =>
    request.post("/api/v1/material-purchases").set("Authorization", `Bearer ${token}`).send({
      plantId: plant.id,
      vendorId,
      materialId: material.id,
      quantity: 1,
      rate: 100,
      paymentStatus: "DUE",
      paidAmount: 0,
      purchaseDate: new Date().toISOString(),
      idempotencyKey: `mp-con-${Date.now()}-${i}`
    })
  );

  const responses = await Promise.all(calls);
  responses.forEach((r) => assert.equal(r.status, 201));

  const stock = await prisma.materialStock.findUniqueOrThrow({ where: { tenantId_plantId_materialId: { tenantId, plantId: plant.id, materialId: material.id } } });
  assert.equal(String(stock.currentQuantity), "5");

  const summary = await prisma.vendorAccountSummary.findFirstOrThrow({ where: { tenantId, vendorId } });
  assert.equal(String(summary.currentOutstanding), "500");
});

test("integration: invalid DUE metadata leaves financial records unchanged", async () => {
  const { request, token, tenantId, userId } = await registerTenant();
  const vendorResp = await createVendor(token, { name: `MP Vendor 7 ${Date.now()}` });
  assert.equal(vendorResp.status, 201);
  const vendorId = vendorResp.body.data.id as string;
  const { plant, material } = await setupMaterialContext(tenantId, userId);

  const before = {
    purchases: await prisma.materialPurchase.count({ where: { tenantId } }),
    stockLedger: await prisma.materialStockLedger.count({ where: { tenantId } }),
    vendorLedger: await prisma.vendorLedger.count({ where: { tenantId, vendorId } }),
    vendorPayments: await prisma.vendorPayment.count({ where: { tenantId, vendorId } })
  };

  const invalid = await request.post("/api/v1/material-purchases").set("Authorization", `Bearer ${token}`).send({
    plantId: plant.id,
    vendorId,
    materialId: material.id,
    quantity: 2,
    rate: 100,
    paymentStatus: "DUE",
    paidAmount: 0,
    paymentDate: new Date().toISOString(),
    purchaseDate: new Date().toISOString(),
    idempotencyKey: `mp-rollback-${Date.now()}`
  });
  assert.equal(invalid.status, 422);

  const after = {
    purchases: await prisma.materialPurchase.count({ where: { tenantId } }),
    stockLedger: await prisma.materialStockLedger.count({ where: { tenantId } }),
    vendorLedger: await prisma.vendorLedger.count({ where: { tenantId, vendorId } }),
    vendorPayments: await prisma.vendorPayment.count({ where: { tenantId, vendorId } })
  };

  assert.deepEqual(after, before);
});

test("integration: replayed PAID purchase is idempotent and does not duplicate payable or ledger", async () => {
  const { request, token, tenantId, userId } = await registerTenant();
  const vendorResp = await createVendor(token, { name: `MP Vendor Replay ${Date.now()}` });
  assert.equal(vendorResp.status, 201);
  const vendorId = vendorResp.body.data.id as string;
  const { plant, material, cashierId } = await setupMaterialContext(tenantId, userId, request, token);

  const key = `mp-replay-paid-${Date.now()}`;
  const payload = {
    plantId: plant.id,
    vendorId,
    materialId: material.id,
    quantity: 3,
    rate: 100,
    paymentStatus: "PAID",
    paidAmount: 300,
    paymentMethod: "UPI",
    purchaseDate: new Date().toISOString(),
    idempotencyKey: key,
    cashierId
  };

  const first = await request.post("/api/v1/material-purchases").set("Authorization", `Bearer ${token}`).send(payload);
  const replay = await request.post("/api/v1/material-purchases").set("Authorization", `Bearer ${token}`).send(payload);
  assert.equal(first.status, 201);
  assert.equal(replay.status, 200);

  const purchases = await prisma.materialPurchase.findMany({ where: { tenantId, idempotencyKey: key } });
  assert.equal(purchases.length, 1);

  const ledgers = await prisma.vendorLedger.findMany({
    where: {
      tenantId,
      vendorId,
      OR: [{ referenceId: purchases[0].id, referenceType: "PURCHASE" }]
    }
  });
  assert.equal(ledgers.filter((row) => row.referenceType === "PURCHASE").length, 1);

  const payment = await prisma.vendorPayment.findFirst({ where: { tenantId, vendorId, idempotencyKey: `${key}:pay` } });
  assert.ok(payment);
  const paymentLedgers = await prisma.vendorLedger.findMany({ where: { tenantId, vendorId, referenceId: payment!.id, referenceType: "PAYMENT" } });
  assert.equal(paymentLedgers.length, 1);

  const summary = await prisma.vendorAccountSummary.findFirstOrThrow({ where: { tenantId, vendorId } });
  assert.equal(String(summary.totalPurchase), "300");
  assert.equal(String(summary.totalPaid), "300");
  assert.equal(String(summary.currentOutstanding), "0");
});

test("integration: material purchase deletion reverses unpaid purchase successfully", async () => {
  const { request, token, tenantId, userId } = await registerTenant();
  const vendorResp = await createVendor(token, { name: `MP Vendor Del 1 ${Date.now()}` });
  assert.equal(vendorResp.status, 201);
  const vendorId = vendorResp.body.data.id as string;
  const { plant, material } = await setupMaterialContext(tenantId, userId);

  // 1. Create unpaid purchase
  const key = `mp-del-unpaid-${Date.now()}`;
  const res = await request.post("/api/v1/material-purchases").set("Authorization", `Bearer ${token}`).send({
    plantId: plant.id,
    vendorId,
    materialId: material.id,
    quantity: 10,
    rate: 100,
    paymentStatus: "DUE",
    paidAmount: 0,
    purchaseDate: new Date().toISOString(),
    idempotencyKey: key
  });
  assert.equal(res.status, 201);
  const purchaseId = res.body.data.id;

  // Verify stock is 10
  let stock = await prisma.materialStock.findFirstOrThrow({ where: { tenantId, plantId: plant.id, materialId: material.id } });
  assert.equal(Number(stock.currentQuantity), 10);

  // Verify vendor outstanding is 1000
  let summary = await prisma.vendorAccountSummary.findFirstOrThrow({ where: { tenantId, vendorId } });
  assert.equal(Number(summary.totalPurchase), 1000);
  assert.equal(Number(summary.currentOutstanding), 1000);

  // 2. Delete the purchase
  const delRes = await request.delete(`/api/v1/material-purchases/${purchaseId}`)
    .set("Authorization", `Bearer ${token}`)
    .send({ reason: "Accidental entry" });
  assert.equal(delRes.status, 200);

  // 3. Verify purchase deleted
  const purchase = await prisma.materialPurchase.findFirst({ where: { id: purchaseId } });
  assert.equal(purchase, null);

  // Verify stock decremented to 0
  stock = await prisma.materialStock.findFirstOrThrow({ where: { tenantId, plantId: plant.id, materialId: material.id } });
  assert.equal(Number(stock.currentQuantity), 0);

  // Verify stock ledgers are removed
  const stockLedgers = await prisma.materialStockLedger.findMany({ where: { referenceId: purchaseId } });
  assert.equal(stockLedgers.length, 0);

  // Verify vendor ledger purchase entry is removed
  const vendorLedgers = await prisma.vendorLedger.findMany({ where: { referenceId: purchaseId } });
  assert.equal(vendorLedgers.length, 0);

  // Verify vendor outstanding reverted
  summary = await prisma.vendorAccountSummary.findFirstOrThrow({ where: { tenantId, vendorId } });
  assert.equal(Number(summary.totalPurchase), 0);
  assert.equal(Number(summary.currentOutstanding), 0);

  // Verify audit log has the deletion log
  const audit = await prisma.auditLog.findFirst({
    where: { tenantId, action: "MATERIAL_PURCHASE_DELETED", entityId: purchaseId }
  });
  assert.ok(audit);
  assert.equal((audit.newValue as any).reason, "Accidental entry");
});

test("integration: material purchase deletion is blocked when active payment exists and allowed when reversed", async () => {
  const { request, token, tenantId, userId } = await registerTenant();
  const vendorResp = await createVendor(token, { name: `MP Vendor Del 2 ${Date.now()}` });
  assert.equal(vendorResp.status, 201);
  const vendorId = vendorResp.body.data.id as string;
  const { plant, material, cashierId } = await setupMaterialContext(tenantId, userId, request, token);

  // 1. Create fully paid purchase
  const key = `mp-del-paid-${Date.now()}`;
  const res = await request.post("/api/v1/material-purchases").set("Authorization", `Bearer ${token}`).send({
    plantId: plant.id,
    vendorId,
    materialId: material.id,
    quantity: 5,
    rate: 100,
    paymentStatus: "PAID",
    paidAmount: 500,
    paymentMethod: "CASH",
    purchaseDate: new Date().toISOString(),
    idempotencyKey: key,
    cashierId
  });
  assert.equal(res.status, 201);
  const purchaseId = res.body.data.id;

  // Verify payment created
  const payment = await prisma.vendorPayment.findFirstOrThrow({ where: { tenantId, idempotencyKey: `${key}:pay` } });
  assert.equal(Number(payment.amount), 500);

  // Verify vendor totals
  let summary = await prisma.vendorAccountSummary.findFirstOrThrow({ where: { tenantId, vendorId } });
  assert.equal(Number(summary.totalPurchase), 500);
  assert.equal(Number(summary.totalPaid), 500);
  assert.equal(Number(summary.currentOutstanding), 0);

  // 2. Try to delete purchase -> should fail with 400 because payment is active
  const badDel = await request.delete(`/api/v1/material-purchases/${purchaseId}`)
    .set("Authorization", `Bearer ${token}`)
    .send({ reason: "Direct deletion should fail" });
  assert.equal(badDel.status, 400);

  // 3. Reverse the payment
  const revRes = await request.post(`/api/v1/vendor-payments/${payment.id}/reverse`)
    .set("Authorization", `Bearer ${token}`)
    .send({ reason: "Operator mistake" });
  assert.equal(revRes.status, 200);

  // 4. Delete purchase -> should now succeed since payment is reversed
  const delRes = await request.delete(`/api/v1/material-purchases/${purchaseId}`)
    .set("Authorization", `Bearer ${token}`)
    .send({ reason: "Reversal test" });
  assert.equal(delRes.status, 200);

  // Verify vendor summary totals reverted
  summary = await prisma.vendorAccountSummary.findFirstOrThrow({ where: { tenantId, vendorId } });
  assert.equal(Number(summary.totalPurchase), 0);
  assert.equal(Number(summary.totalPaid), 0);
  assert.equal(Number(summary.currentOutstanding), 0);
});

test("integration: material purchase deletion blocks when stock would go negative", async () => {
  const { request, token, tenantId, userId } = await registerTenant();
  const vendorResp = await createVendor(token, { name: `MP Vendor Del 3 ${Date.now()}` });
  assert.equal(vendorResp.status, 201);
  const vendorId = vendorResp.body.data.id as string;
  const { plant, material } = await setupMaterialContext(tenantId, userId);

  // 1. Create purchase of 10 units
  const key = `mp-del-neg-${Date.now()}`;
  const res = await request.post("/api/v1/material-purchases").set("Authorization", `Bearer ${token}`).send({
    plantId: plant.id,
    vendorId,
    materialId: material.id,
    quantity: 10,
    rate: 100,
    paymentStatus: "DUE",
    paidAmount: 0,
    purchaseDate: new Date().toISOString(),
    idempotencyKey: key
  });
  assert.equal(res.status, 201);
  const purchaseId = res.body.data.id;

  // 2. Consume stock by manually adjusting decrement of 5 units (leaving 5 units)
  await prisma.materialStock.update({
    where: { tenantId_plantId_materialId: { tenantId, plantId: plant.id, materialId: material.id } },
    data: { currentQuantity: { decrement: 5 } }
  });

  // 3. Attempt to delete purchase of 10 units -> stock will go below 0 (-5), so it must be blocked!
  const delRes = await request.delete(`/api/v1/material-purchases/${purchaseId}`)
    .set("Authorization", `Bearer ${token}`)
    .send({ reason: "Reversal should fail" });
  assert.equal(delRes.status, 400);
  assert.equal(delRes.body.error.code, "MATERIAL_STOCK_CONSUMED");

  // Verify purchase still exists
  const purchase = await prisma.materialPurchase.findFirst({ where: { id: purchaseId } });
  assert.ok(purchase);
});

test("integration: material purchase deletion restricts by role and tenant isolation", async () => {
  const { request, token: ownerToken, tenantId: tenantA, userId: ownerA } = await registerTenant();
  const { token: otherToken, tenantId: tenantB, userId: ownerB } = await registerTenant();

  const vendorResp = await createVendor(ownerToken, { name: `MP Vendor Deny ${Date.now()}` });
  assert.equal(vendorResp.status, 201);
  const vendorId = vendorResp.body.data.id as string;
  const { plant, material } = await setupMaterialContext(tenantA, ownerA);

  // Create purchase in Tenant A
  const key = `mp-del-auth-${Date.now()}`;
  const res = await request.post("/api/v1/material-purchases").set("Authorization", `Bearer ${ownerToken}`).send({
    plantId: plant.id,
    vendorId,
    materialId: material.id,
    quantity: 5,
    rate: 100,
    paymentStatus: "DUE",
    paidAmount: 0,
    purchaseDate: new Date().toISOString(),
    idempotencyKey: key
  });
  assert.equal(res.status, 201);
  const purchaseId = res.body.data.id;

  // 1. Worker login attempts deletion -> 403 Forbidden
  const bcrypt = require("bcryptjs");
  const workerRole = await prisma.role.create({ data: { tenantId: tenantA, name: "Worker", permissions: {} } });
  const mobile = "7" + Math.floor(100000000 + Math.random() * 900000000).toString();
  await prisma.user.create({
    data: {
      tenantId: tenantA,
      fullName: "Worker A",
      mobile,
      passwordHash: await bcrypt.hash("Password@123", 10),
      roleId: workerRole.id
    }
  });
  const loginRes = await request.post("/api/v1/auth/login").send({ identifier: mobile, password: "Password@123" });
  const workerToken = loginRes.body.data.accessToken;

  const delWorker = await request.delete(`/api/v1/material-purchases/${purchaseId}`)
    .set("Authorization", `Bearer ${workerToken}`)
    .send({ reason: "Worker deletion" });
  assert.equal(delWorker.status, 403);

  // 2. Tenant B attempts deletion -> 404 (or 403 plant authorization check)
  const delTenantB = await request.delete(`/api/v1/material-purchases/${purchaseId}`)
    .set("Authorization", `Bearer ${otherToken}`)
    .send({ reason: "Cross tenant deletion" });
  assert.equal(delTenantB.status, 404);
});

test("integration: material purchase cashier integration validates cashier requirement and updates cashier balance", async () => {
  const { request, token, tenantId, userId } = await registerTenant();
  const vendorResp = await createVendor(token, { name: `Cashier Vendor ${Date.now()}` });
  assert.equal(vendorResp.status, 201);
  const vendorId = vendorResp.body.data.id as string;
  const { plant, material } = await setupMaterialContext(tenantId, userId);

  // 1. Create a cashier
  const cashierRes = await request.post("/api/v1/cashiers")
    .set("Authorization", `Bearer ${token}`)
    .send({
      userId,
      plantId: plant.id,
      openingBalance: 5000,
      isActive: true
    });
  assert.equal(cashierRes.status, 201);
  const cashierId = cashierRes.body.data.id;

  // 2. Try to create paid purchase without cashierId -> should fail validation
  const badRes = await request.post("/api/v1/material-purchases")
    .set("Authorization", `Bearer ${token}`)
    .send({
      plantId: plant.id,
      vendorId,
      materialId: material.id,
      quantity: 10,
      rate: 100,
      paymentStatus: "PAID",
      paidAmount: 1000,
      paymentMethod: "CASH",
      purchaseDate: new Date().toISOString(),
      idempotencyKey: `mp-bad-${Date.now()}`
    });
  assert.equal(badRes.status, 422);

  // 3. Create paid purchase with cashierId -> should succeed and update cashier balance
  const key = `mp-cashier-${Date.now()}`;
  const res = await request.post("/api/v1/material-purchases")
    .set("Authorization", `Bearer ${token}`)
    .send({
      plantId: plant.id,
      vendorId,
      materialId: material.id,
      quantity: 10,
      rate: 100,
      paymentStatus: "PAID",
      paidAmount: 1000,
      paymentMethod: "CASH",
      purchaseDate: new Date().toISOString(),
      idempotencyKey: key,
      cashierId
    });
  assert.equal(res.status, 201);

  // 4. Verify cashier balance is decremented by 1000 (query computed summary from API)
  const summaryRes = await request.get(`/api/v1/cashiers/${cashierId}/summary`).set("Authorization", `Bearer ${token}`);
  assert.equal(summaryRes.status, 200);
  assert.equal(String(summaryRes.body.data.currentBalance), "4000");

  // 5. Verify cashier ledger entry is created (schema uses debitAmount / transactionType)
  const ledger = await prisma.cashierLedger.findFirstOrThrow({ where: { tenantId, cashierId, transactionType: "VENDOR_PAYMENT" } });
  assert.equal(String(ledger.debitAmount), "1000");
  assert.equal(ledger.transactionType, "VENDOR_PAYMENT");

  // 6. Verify that deletion of this purchase is restricted since it has active payments
  const purchaseId = res.body.data.id;
  const delRes = await request.delete(`/api/v1/material-purchases/${purchaseId}`)
    .set("Authorization", `Bearer ${token}`)
    .send({ reason: "Restricted deletion" });
  assert.equal(delRes.status, 400);
});

