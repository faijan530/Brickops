import test from "node:test";
import assert from "node:assert/strict";
import { prisma } from "../../src/core/prisma/client";
import { registerTenant, createVendor } from "../helpers/vendor-test.utils";

test("integration: CONCURRENCY — Vendor Advance cannot be over-consumed into negative balance", async () => {
  const { request, token, tenantId } = await registerTenant();

  // 1. Create Vendor with ₹1,00,000 Advance
  const vendorRes = await request.post("/api/v1/vendors").set("Authorization", `Bearer ${token}`).send({
    name: `Concurrency Vendor ${Date.now()}`,
    openingBalance: { amount: 100000, balanceType: "ADVANCE", remarks: "Initial advance pool" }
  });
  assert.equal(vendorRes.status, 201);
  const vendorId = vendorRes.body.data.id as string;

  // Setup plant, unit, material for purchase
  const plant = await prisma.plant.create({ data: { tenantId, name: `Conc Plant ${Date.now()}`, address: "A", state: "MP", district: "Rewa", status: "ACTIVE" } });
  const unit = await prisma.unit.create({ data: { tenantId, name: "Bags", code: `BAG-CONC-${Date.now()}` } });
  const material = await prisma.materialType.create({ data: { tenantId, name: "Cement", unitId: unit.id, description: "OPC 53" } });
  await prisma.userPlant.create({ data: { tenantId, userId: (await prisma.user.findFirstOrThrow({ where: { tenantId } })).id, plantId: plant.id, isActive: true } });

  // Verify starting summary
  let summary = await prisma.vendorAccountSummary.findFirstOrThrow({ where: { tenantId, vendorId } });
  assert.equal(Number(summary.availableAdvance), 100000);
  assert.equal(Number(summary.currentOutstanding), 0);

  // 2. Fire two concurrent purchases of ₹80,000 each (both useAdvance = true)
  const purchasePayloadA = {
    plantId: plant.id,
    vendorId,
    materialId: material.id,
    unitId: unit.id,
    quantity: 100,
    rate: 800,
    materialAmount: 80000,
    transportCost: 0,
    totalAmount: 80000,
    paymentStatus: "DUE",
    paidAmount: 0,
    dueAmount: 80000,
    purchaseDate: new Date().toISOString(),
    useAdvance: true,
    idempotencyKey: `conc-pur-a-${Date.now()}`
  };
  const purchasePayloadB = {
    plantId: plant.id,
    vendorId,
    materialId: material.id,
    unitId: unit.id,
    quantity: 100,
    rate: 800,
    materialAmount: 80000,
    transportCost: 0,
    totalAmount: 80000,
    paymentStatus: "DUE",
    paidAmount: 0,
    dueAmount: 80000,
    purchaseDate: new Date().toISOString(),
    useAdvance: true,
    idempotencyKey: `conc-pur-b-${Date.now()}`
  };

  const [resA, resB] = await Promise.all([
    request.post("/api/v1/material-purchases").set("Authorization", `Bearer ${token}`).send(purchasePayloadA),
    request.post("/api/v1/material-purchases").set("Authorization", `Bearer ${token}`).send(purchasePayloadB)
  ]);

  assert.equal(resA.status, 201);
  assert.equal(resB.status, 201);

  // 3. Verify invariants after concurrent execution
  summary = await prisma.vendorAccountSummary.findFirstOrThrow({ where: { tenantId, vendorId } });
  assert.ok(Number(summary.availableAdvance) >= 0, "availableAdvance must NEVER be negative");
  assert.equal(Number(summary.availableAdvance), 0, "All 100,000 available advance consumed");
  assert.equal(Number(summary.currentOutstanding), 60000, "Total purchases 160,000 - 100,000 advance applied = 60,000 outstanding");

  const settlements = await prisma.advanceSettlement.findMany({ where: { tenantId, vendorId, status: "ACTIVE" } });
  const totalSettled = settlements.reduce((sum, row) => sum + Number(row.amount), 0);
  assert.equal(totalSettled, 100000, "Total advance applied across settlements must equal original available advance 100,000");

  const cashierEntries = await prisma.cashierLedger.findMany({ where: { tenantId } });
  assert.equal(cashierEntries.length, 0, "Advance settlement must NOT create Cashier movements");
});

test("integration: CONCURRENCY — Customer Advance cannot be over-consumed into negative balance", async () => {
  const { request, token, tenantId } = await registerTenant();

  // Create Customer with ₹50,000 Advance
  const customerRes = await request.post("/api/v1/customers").set("Authorization", `Bearer ${token}`).send({
    name: `Concurrency Customer ${Date.now()}`,
    openingBalance: { amount: 50000, balanceType: "ADVANCE", remarks: "Prepaid balance" }
  });
  assert.equal(customerRes.status, 201);
  const customerId = customerRes.body.data.id as string;

  const plant = await prisma.plant.create({ data: { tenantId, name: `Cust Conc Plant ${Date.now()}`, address: "A", state: "MP", district: "Rewa", status: "ACTIVE" } });
  const brick = await prisma.brickSize.create({ data: { tenantId, name: `Cust Conc Brick ${Date.now()}`, sizeLabel: "4x8", status: "ACTIVE" } });
  await prisma.finishedGoodsStock.create({ data: { tenantId, plantId: plant.id, brickSizeId: brick.id, availableQuantity: 10000 } });
  await prisma.userPlant.create({ data: { tenantId, userId: (await prisma.user.findFirstOrThrow({ where: { tenantId } })).id, plantId: plant.id, isActive: true } });

  // Fire two concurrent sales of ₹40,000 each (both useAdvance = true)
  const salePayloadA = {
    plantId: plant.id,
    customerId,
    salesDate: new Date().toISOString(),
    idempotencyKey: `conc-sale-a-${Date.now()}`,
    invoiceType: "NON_GST",
    receivedAmount: 0,
    useAdvance: true,
    items: [{ brickSizeId: brick.id, quantity: 4000, rate: 10 }]
  };
  const salePayloadB = {
    plantId: plant.id,
    customerId,
    salesDate: new Date().toISOString(),
    idempotencyKey: `conc-sale-b-${Date.now()}`,
    invoiceType: "NON_GST",
    receivedAmount: 0,
    useAdvance: true,
    items: [{ brickSizeId: brick.id, quantity: 4000, rate: 10 }]
  };

  const [resA, resB] = await Promise.all([
    request.post("/api/v1/sales").set("Authorization", `Bearer ${token}`).send(salePayloadA),
    request.post("/api/v1/sales").set("Authorization", `Bearer ${token}`).send(salePayloadB)
  ]);

  assert.equal(resA.status, 201);
  assert.equal(resB.status, 201);

  const summary = await prisma.customerAccountSummary.findFirstOrThrow({ where: { tenantId, customerId } });
  assert.ok(Number(summary.availableAdvance) >= 0, "availableAdvance must NEVER be negative");
  assert.equal(Number(summary.availableAdvance), 0);
  assert.equal(Number(summary.currentOutstanding), 30000, "80,000 total sales - 50,000 advance applied = 30,000 outstanding");

  const settlements = await prisma.advanceSettlement.findMany({ where: { tenantId, customerId, status: "ACTIVE" } });
  const totalSettled = settlements.reduce((sum, row) => sum + Number(row.amount), 0);
  assert.equal(totalSettled, 50000);
});

test("integration: PLANT AUTHORIZATION — Advance Settlement Reversal enforces plant scope", async () => {
  const { request, token, tenantId } = await registerTenant();

  const plantA = await prisma.plant.create({ data: { tenantId, name: `Plant A ${Date.now()}`, address: "A", state: "MP", district: "Rewa", status: "ACTIVE" } });
  const plantB = await prisma.plant.create({ data: { tenantId, name: `Plant B ${Date.now()}`, address: "B", state: "MP", district: "Satna", status: "ACTIVE" } });

  const unit = await prisma.unit.create({ data: { tenantId, name: "Bags", code: `BAG-PLANT-${Date.now()}` } });
  const material = await prisma.materialType.create({ data: { tenantId, name: "Cement", unitId: unit.id } });

  const user = await prisma.user.findFirstOrThrow({ where: { tenantId } });

  // Grant user access ONLY to Plant A
  await prisma.userPlant.create({ data: { tenantId, userId: user.id, plantId: plantA.id, isActive: true } });

  // Vendor with Advance
  const vendorRes = await createVendor(token, { name: `Plant Scope Vendor ${Date.now()}` });
  const vendorId = vendorRes.body.data.id as string;
  await request.post("/api/v1/vendor-payments").set("Authorization", `Bearer ${token}`).send({
    vendorId,
    amount: 50000,
    paymentMethod: "BANK_TRANSFER",
    paymentDate: new Date().toISOString(),
    purpose: "ADVANCE",
    idempotencyKey: `plant-adv-${Date.now()}`
  });

  // Create Purchase in Plant A
  const purchaseA = await request.post("/api/v1/material-purchases").set("Authorization", `Bearer ${token}`).send({
    plantId: plantA.id,
    vendorId,
    materialId: material.id,
    unitId: unit.id,
    quantity: 10,
    rate: 1000,
    totalAmount: 10000,
    paymentStatus: "DUE",
    paidAmount: 0,
    dueAmount: 10000,
    purchaseDate: new Date().toISOString(),
    useAdvance: true,
    idempotencyKey: `pur-planta-${Date.now()}`
  });
  assert.equal(purchaseA.status, 201);
  const purchaseAId = (purchaseA.body.data.id ?? purchaseA.body.data.purchase?.id) as string;

  const settlementA = await prisma.advanceSettlement.findFirstOrThrow({ where: { tenantId, purchaseId: purchaseAId } });

  // Reversing Plant A settlement should succeed for Plant A user
  const revA = await request
    .post(`/api/v1/advance-settlements/${settlementA.id}/reverse`)
    .set("Authorization", `Bearer ${token}`)
    .send({ reason: "Plant A user reversing Plant A settlement" });
  assert.equal(revA.status, 200);

  // Now create Purchase in Plant B (temporarily grant access to setup)
  await prisma.userPlant.create({ data: { tenantId, userId: user.id, plantId: plantB.id, isActive: true } });
  const purchaseB = await request.post("/api/v1/material-purchases").set("Authorization", `Bearer ${token}`).send({
    plantId: plantB.id,
    vendorId,
    materialId: material.id,
    unitId: unit.id,
    quantity: 10,
    rate: 1000,
    totalAmount: 10000,
    paymentStatus: "DUE",
    paidAmount: 0,
    dueAmount: 10000,
    purchaseDate: new Date().toISOString(),
    useAdvance: true,
    idempotencyKey: `pur-plantb-${Date.now()}`
  });
  assert.equal(purchaseB.status, 201);
  const purchaseBId = (purchaseB.body.data.id ?? purchaseB.body.data.purchase?.id) as string;
  const settlementB = await prisma.advanceSettlement.findFirstOrThrow({ where: { tenantId, purchaseId: purchaseBId } });

  // Revoke user access to Plant B
  await prisma.userPlant.deleteMany({ where: { tenantId, userId: user.id, plantId: plantB.id } });

  // Reversing Plant B settlement should be DENIED (403)
  const revB = await request
    .post(`/api/v1/advance-settlements/${settlementB.id}/reverse`)
    .set("Authorization", `Bearer ${token}`)
    .send({ reason: "Unauthorized attempt on Plant B" });
  assert.equal(revB.status, 403);
  assert.equal(revB.body.error.code, "PLANT_ACCESS_FORBIDDEN");
});

test("integration: OPENING BALANCE — Opening positions initialize account without altering operational totals", async () => {
  const { request, token, tenantId } = await registerTenant();

  // 1. Customer Opening Receivable ₹25,000
  const custRes = await request.post("/api/v1/customers").set("Authorization", `Bearer ${token}`).send({
    name: `Op Customer ${Date.now()}`,
    openingBalance: { amount: 25000, balanceType: "CUSTOMER_OWES", remarks: "Opening due" }
  });
  assert.equal(custRes.status, 201);
  const custId = custRes.body.data.id as string;

  const custSummary = await prisma.customerAccountSummary.findFirstOrThrow({ where: { tenantId, customerId: custId } });
  assert.equal(Number(custSummary.currentOutstanding), 25000);
  assert.equal(Number(custSummary.availableAdvance), 0);
  assert.equal(Number(custSummary.totalSales), 0, "Opening receivable must NOT increment totalSales");
  assert.equal(Number(custSummary.totalReceived), 0, "Opening receivable must NOT increment totalReceived");

  // 2. Vendor Opening Advance ₹15,000
  const vendRes = await request.post("/api/v1/vendors").set("Authorization", `Bearer ${token}`).send({
    name: `Op Vendor ${Date.now()}`,
    openingBalance: { amount: 15000, balanceType: "ADVANCE", remarks: "Opening prepaid" }
  });
  assert.equal(vendRes.status, 201);
  const vendId = vendRes.body.data.id as string;

  const vendSummary = await prisma.vendorAccountSummary.findFirstOrThrow({ where: { tenantId, vendorId: vendId } });
  assert.equal(Number(vendSummary.currentOutstanding), 0);
  assert.equal(Number(vendSummary.availableAdvance), 15000);
  assert.equal(Number(vendSummary.totalPurchase), 0, "Opening advance must NOT increment totalPurchase");
  assert.equal(Number(vendSummary.totalPaid), 0, "Opening advance must NOT increment totalPaid");

  const cashierEntries = await prisma.cashierLedger.findMany({ where: { tenantId } });
  assert.equal(cashierEntries.length, 0, "Opening balance creation must NOT hit CashierLedger");
});
