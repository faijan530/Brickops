import test from "node:test";
import assert from "node:assert/strict";
import { prisma } from "../../src/core/prisma/client";
import { registerTenant } from "../helpers/vendor-test.utils";

test("integration: cashier funding keeps handovers out of collections and uses exact idempotency", async () => {
  const { request, token, tenantId, userId } = await registerTenant();

  const plant = await prisma.plant.create({
    data: {
      tenantId,
      name: `Funding Regression Plant ${Date.now()}`,
      address: "Regression Plant",
      state: "MH",
      district: "Pune",
      status: "ACTIVE"
    }
  });

  await prisma.userPlant.create({
    data: { tenantId, userId, plantId: plant.id, isActive: true }
  });

  const senderCashierRes = await request
    .post("/api/v1/cashiers")
    .set("Authorization", `Bearer ${token}`)
    .send({
      userId,
      plantId: plant.id,
      openingBalance: 10000,
      isActive: true
    });

  assert.equal(senderCashierRes.status, 201);
  const senderCashierId = senderCashierRes.body.data.id as string;

  const fundingKey = crypto.randomUUID();
  const fundingPayload = {
    sourceType: "OWNER_CONTRIBUTION",
    sourceName: "Owner",
    amount: 5000,
    transactionDate: "2026-09-16T10:00:00.000Z",
    remarks: "Regression funding",
    idempotencyKey: fundingKey
  };

  const fundingRes = await request
    .post(`/api/v1/cashiers/${senderCashierId}/funds`)
    .set("Authorization", `Bearer ${token}`)
    .send(fundingPayload);

  assert.equal(fundingRes.status, 201);

  // A reused idempotency key is only a duplicate when the normalized request is exactly the same.
  // Even a sub-second transaction-date change is a materially different financial request.
  const changedDateRes = await request
    .post(`/api/v1/cashiers/${senderCashierId}/funds`)
    .set("Authorization", `Bearer ${token}`)
    .send({
      ...fundingPayload,
      transactionDate: "2026-09-16T10:00:00.500Z"
    });

  assert.equal(changedDateRes.status, 409);
  assert.equal(changedDateRes.body?.error?.code ?? changedDateRes.body?.code, "CASHIER_FUNDING_IDEMPOTENCY_CONFLICT");

  const cashierRole = await prisma.role.findFirstOrThrow({
    where: { tenantId, name: "Cashier" }
  });

  const recipientUser = await prisma.user.create({
    data: {
      tenantId,
      fullName: "Funding Regression Recipient",
      mobile: `8${Math.floor(100000000 + Math.random() * 900000000)}`,
      email: `funding-regression-${Date.now()}@example.com`,
      passwordHash: "hash",
      roleId: cashierRole.id
    }
  });

  const recipientCashier = await prisma.cashier.create({
    data: {
      tenantId,
      userId: recipientUser.id,
      plantId: plant.id,
      openingBalance: 0,
      isActive: true,
      createdBy: userId
    }
  });

  const handoverRes = await request
    .post("/api/v1/cashiers/handovers")
    .set("Authorization", `Bearer ${token}`)
    .send({
      cashierId: senderCashierId,
      amount: 3000,
      receivedByUserId: recipientUser.id,
      handoverDate: "2026-09-16T11:00:00.000Z",
      remarks: "Regression handover"
    });

  assert.equal(handoverRes.status, 201);

  const recipientSummaryRes = await request
    .get(`/api/v1/cashiers/${recipientCashier.id}/summary`)
    .set("Authorization", `Bearer ${token}`);

  assert.equal(recipientSummaryRes.status, 200);
  assert.equal(Number(recipientSummaryRes.body.data.currentBalance), 3000);
  assert.equal(Number(recipientSummaryRes.body.data.totalCredit), 0);
  assert.equal(Number(recipientSummaryRes.body.data.totalFundsAdded ?? 0), 0);

  const senderSummaryRes = await request
    .get(`/api/v1/cashiers/${senderCashierId}/summary`)
    .set("Authorization", `Bearer ${token}`);

  assert.equal(senderSummaryRes.status, 200);
  assert.equal(Number(senderSummaryRes.body.data.totalCredit), 0);
  assert.equal(Number(senderSummaryRes.body.data.totalFundsAdded), 5000);
  assert.equal(Number(senderSummaryRes.body.data.currentBalance), 12000);

  const recipientLedgerRes = await request
    .get(`/api/v1/cashiers/${recipientCashier.id}/ledger`)
    .set("Authorization", `Bearer ${token}`);

  assert.equal(recipientLedgerRes.status, 200);
  const receivedHandover = recipientLedgerRes.body.data.rows.find(
    (row: any) => row.referenceType === "CASH_HANDOVER" && row.transactionType === "MANUAL_CREDIT"
  );

  assert.ok(receivedHandover, "Recipient cash handover credit should remain identifiable as a handover");
  assert.equal(receivedHandover.fundingSourceType, undefined);
});