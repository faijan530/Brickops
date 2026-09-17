import test from "node:test";
import assert from "node:assert/strict";
import { prisma } from "../../src/core/prisma/client";
import { signAccessToken } from "../../src/modules/auth/utils/jwt";
import { registerTenant } from "../helpers/vendor-test.utils";

test("integration: cashier external funding - full scenarios A-G, security & regressions", async () => {
  const { request, token: ownerToken, tenantId, userId: ownerUserId } = await registerTenant();

  // Create two plants
  const plantA = await prisma.plant.create({
    data: { tenantId, name: `Plant A ${Date.now()}`, address: "A", state: "MP", district: "Rewa", status: "ACTIVE" }
  });
  const plantB = await prisma.plant.create({
    data: { tenantId, name: `Plant B ${Date.now()}`, address: "B", state: "MP", district: "Satna", status: "ACTIVE" }
  });

  // Assign owner to Plant A
  await prisma.userPlant.create({ data: { tenantId, userId: ownerUserId, plantId: plantA.id, isActive: true } });

  // Create active Cashier at Plant A with Opening Balance = 20,000
  const cashierRes = await request
    .post("/api/v1/cashiers")
    .set("Authorization", `Bearer ${ownerToken}`)
    .send({
      userId: ownerUserId,
      plantId: plantA.id,
      openingBalance: 20000,
      isActive: true
    });
  assert.equal(cashierRes.status, 201);
  const cashierId = cashierRes.body.data.id as string;

  // Verify initial state
  const initialSummary = await request
    .get(`/api/v1/cashiers/${cashierId}/summary`)
    .set("Authorization", `Bearer ${ownerToken}`);
  assert.equal(initialSummary.status, 200);
  assert.equal(Number(initialSummary.body.data.openingBalance), 20000);
  assert.equal(Number(initialSummary.body.data.currentBalance), 20000);
  assert.equal(Number(initialSummary.body.data.totalCredit), 0);
  assert.equal(Number(initialSummary.body.data.totalFundsAdded ?? 0), 0);

  // -------------------------------------------------------------
  // Scenario A — Owner Funds (+₹30,000)
  // Cashier balance before: ₹20,000 -> after: ₹50,000
  // Customer collections must remain ₹0
  // -------------------------------------------------------------
  const ownerKey = crypto.randomUUID();
  const fundResA = await request
    .post(`/api/v1/cashiers/${cashierId}/funds`)
    .set("Authorization", `Bearer ${ownerToken}`)
    .send({
      sourceType: "OWNER_CONTRIBUTION",
      sourceName: "Owner Capital",
      amount: 30000,
      transactionDate: "2026-09-16T10:00:00.000Z",
      referenceNumber: "REF-OWNER-01",
      remarks: "Infusion for brick raw materials",
      idempotencyKey: ownerKey
    });
  assert.equal(fundResA.status, 201);
  assert.equal(fundResA.body.data.duplicate, false);
  assert.equal(fundResA.body.data.sourceType, "OWNER_CONTRIBUTION");
  assert.equal(Number(fundResA.body.data.amount), 30000);

  const summaryA = await request
    .get(`/api/v1/cashiers/${cashierId}/summary`)
    .set("Authorization", `Bearer ${ownerToken}`);
  assert.equal(summaryA.status, 200);
  assert.equal(Number(summaryA.body.data.currentBalance), 50000); // 20k + 30k = 50k
  assert.equal(Number(summaryA.body.data.totalFundsAdded), 30000);
  assert.equal(Number(summaryA.body.data.totalCredit), 0); // MUST NOT inflate customer collections!

  // -------------------------------------------------------------
  // Scenario B — Loan / Borrowed Money (+₹1,00,000 from Rajesh)
  // Cashier balance: ₹50,000 -> ₹1,50,000
  // Customer collections must remain ₹0
  // -------------------------------------------------------------
  const loanKey = crypto.randomUUID();
  const fundResB = await request
    .post(`/api/v1/cashiers/${cashierId}/funds`)
    .set("Authorization", `Bearer ${ownerToken}`)
    .send({
      sourceType: "LOAN_RECEIVED",
      sourceName: "Rajesh",
      amount: 100000,
      transactionDate: "2026-09-16T11:00:00.000Z",
      referenceNumber: "LOAN-RAJESH-99",
      remarks: "Short term operational loan",
      idempotencyKey: loanKey
    });
  assert.equal(fundResB.status, 201);
  assert.equal(fundResB.body.data.sourceType, "LOAN_RECEIVED");

  const summaryB = await request
    .get(`/api/v1/cashiers/${cashierId}/summary`)
    .set("Authorization", `Bearer ${ownerToken}`);
  assert.equal(Number(summaryB.body.data.currentBalance), 150000);
  assert.equal(Number(summaryB.body.data.totalFundsAdded), 130000);
  assert.equal(Number(summaryB.body.data.totalCredit), 0); // Non-sales collections unchanged!

  // Verify Ledger record has correct classifications
  const ledgerB = await request
    .get(`/api/v1/cashiers/${cashierId}/ledger`)
    .set("Authorization", `Bearer ${ownerToken}`);
  assert.equal(ledgerB.status, 200);
  const loanRow = ledgerB.body.data.rows.find(
    (r: any) => r.fundingSourceType === "LOAN_RECEIVED" || r.referenceType === "CASHIER_FUNDING:LOAN_RECEIVED"
  );
  assert.ok(loanRow, "Loan row should be present in cashier ledger");
  assert.equal(Number(loanRow.creditAmount), 100000);
  assert.equal(loanRow.fundingSourceType, "LOAN_RECEIVED");

  // -------------------------------------------------------------
  // Scenario C — Expense after Funding (-₹40,000)
  // Cashier: ₹1,50,000 -> ₹1,10,000
  // Both funding and expense visibly distinct in ledger
  // -------------------------------------------------------------
  const categoryRes = await request
    .post("/api/v1/expense-categories")
    .set("Authorization", `Bearer ${ownerToken}`)
    .send({ name: `Maintenance ${Date.now()}` });
  assert.equal(categoryRes.status, 201);
  const categoryId = categoryRes.body.data.id as string;

  const expenseRes = await request
    .post("/api/v1/expenses")
    .set("Authorization", `Bearer ${ownerToken}`)
    .send({
      plantId: plantA.id,
      categoryId,
      amount: 40000,
      expenseDate: new Date().toISOString(),
      paymentMethod: "CASH",
      cashierId,
      idempotencyKey: `exp-${Date.now()}`,
      notes: "Plant maintenance"
    });
  assert.equal(expenseRes.status, 201);

  const summaryC = await request
    .get(`/api/v1/cashiers/${cashierId}/summary`)
    .set("Authorization", `Bearer ${ownerToken}`);
  assert.equal(Number(summaryC.body.data.currentBalance), 110000);
  assert.equal(Number(summaryC.body.data.totalDebit), 40000);
  assert.equal(Number(summaryC.body.data.totalFundsAdded), 130000);
  assert.equal(Number(summaryC.body.data.totalCredit), 0);

  // -------------------------------------------------------------
  // Scenario D — Customer Payment (+₹25,000)
  // Cashier: ₹1,10,000 -> ₹1,35,000
  // Customer collection metric must increase by ONLY ₹25,000 (not loans/funds!)
  // -------------------------------------------------------------
  const customer = await prisma.customer.create({
    data: { tenantId, name: `Customer Scenario D ${Date.now()}`, mobile: "9876543210", status: "ACTIVE" }
  });

  const sale = await prisma.sale.create({
    data: {
      tenantId,
      customerId: customer.id,
      plantId: plantA.id,
      invoiceNumber: `INV-SCEN-D-${Date.now()}`,
      salesDate: new Date(),
      subtotalAmount: 25000,
      taxableAmount: 25000,
      gstAmount: 0,
      totalAmount: 25000,
      dueAmount: 25000,
      paidAmount: 0,
      salesStatus: "COMPLETED",
      paymentStatus: "DUE",
      createdBy: ownerUserId
    }
  });

  await prisma.customerLedger.create({
    data: {
      tenantId,
      customerId: customer.id,
      referenceId: sale.id,
      referenceType: "SALE",
      entryType: "SALE",
      debit: 25000,
      credit: 0,
      balanceAfter: 25000,
      createdBy: ownerUserId
    }
  });

  const custPayRes = await request
    .post("/api/v1/customer-payments")
    .set("Authorization", `Bearer ${ownerToken}`)
    .send({
      customerId: customer.id,
      amount: 25000,
      paymentMethod: "CASH",
      paymentDate: new Date().toISOString(),
      cashierId,
      plantId: plantA.id,
      notes: "Cash payment for Scenario D"
    });
  assert.equal(custPayRes.status, 201);

  const summaryD = await request
    .get(`/api/v1/cashiers/${cashierId}/summary`)
    .set("Authorization", `Bearer ${ownerToken}`);
  assert.equal(Number(summaryD.body.data.currentBalance), 135000); // 110k + 25k = 135k
  assert.equal(Number(summaryD.body.data.totalFundsAdded), 130000);
  assert.equal(Number(summaryD.body.data.totalCredit), 25000); // Only customer payment of 25k!

  // Check cashier list endpoint returns identical isolated metrics
  const listD = await request
    .get("/api/v1/cashiers")
    .set("Authorization", `Bearer ${ownerToken}`);
  const listedCashier = listD.body.data.find((c: any) => c.id === cashierId);
  assert.equal(Number(listedCashier.currentBalance), 135000);
  assert.equal(Number(listedCashier.totalCredit), 25000);
  assert.equal(Number(listedCashier.totalFundsAdded), 130000);

  // -------------------------------------------------------------
  // Scenario E — Duplicate Submission / Idempotency
  // Same ₹10,000 Owner Contribution submitted twice with same key
  // Only ₹10,000 added once, not ₹20,000
  // -------------------------------------------------------------
  const dupKey = crypto.randomUUID();
  const dupPayload = {
    sourceType: "OWNER_CONTRIBUTION" as const,
    sourceName: "Owner Re-investment",
    amount: 10000,
    transactionDate: "2026-09-16T14:00:00.000Z",
    referenceNumber: "REF-DUP-01",
    remarks: "Testing duplicate prevention",
    idempotencyKey: dupKey
  };

  const dupRes1 = await request
    .post(`/api/v1/cashiers/${cashierId}/funds`)
    .set("Authorization", `Bearer ${ownerToken}`)
    .send(dupPayload);
  assert.equal(dupRes1.status, 201);
  assert.equal(dupRes1.body.data.duplicate, false);

  const dupRes2 = await request
    .post(`/api/v1/cashiers/${cashierId}/funds`)
    .set("Authorization", `Bearer ${ownerToken}`)
    .send(dupPayload);
  assert.equal(dupRes2.status, 200); // Duplicate returns 200 OK
  assert.equal(dupRes2.body.data.duplicate, true);
  assert.equal(dupRes2.body.data.id, dupRes1.body.data.id);

  const summaryE = await request
    .get(`/api/v1/cashiers/${cashierId}/summary`)
    .set("Authorization", `Bearer ${ownerToken}`);
  assert.equal(Number(summaryE.body.data.currentBalance), 145000); // Exactly 135k + 10k = 145k

  // Idempotency Conflict: reusing same key with different amount must return 409
  const conflictRes = await request
    .post(`/api/v1/cashiers/${cashierId}/funds`)
    .set("Authorization", `Bearer ${ownerToken}`)
    .send({
      ...dupPayload,
      amount: 99999
    });
  assert.equal(conflictRes.status, 409);

  // -------------------------------------------------------------
  // Scenario F — Unauthorized Access
  // Staff or Accountant role attempting Add Funds directly via API
  // Must be rejected with 403 Forbidden
  // -------------------------------------------------------------
  const accountantRole = await prisma.role.findFirstOrThrow({
    where: { tenantId, name: "Accountant" }
  });
  const accountantUser = await prisma.user.create({
    data: {
      tenantId,
      fullName: "Staff Accountant",
      mobile: "9" + Math.floor(100000000 + Math.random() * 900000000).toString(),
      email: `accountant-${Date.now()}@example.com`,
      passwordHash: "hash",
      roleId: accountantRole.id
    }
  });
  const sessionAcc = await prisma.session.create({
    data: {
      tenantId,
      userId: accountantUser.id,
      status: "ACTIVE",
      refreshTokenId: crypto.randomUUID(),
      expiresAt: new Date(Date.now() + 86400000)
    }
  });
  const accountantToken = signAccessToken({
    sub: accountantUser.id,
    tenantId,
    roleId: accountantRole.id,
    roleName: "Accountant",
    sessionId: sessionAcc.id
  });

  const unauthRes = await request
    .post(`/api/v1/cashiers/${cashierId}/funds`)
    .set("Authorization", `Bearer ${accountantToken}`)
    .send({
      sourceType: "OWNER_CONTRIBUTION",
      sourceName: "Hacked Funds",
      amount: 5000,
      transactionDate: "2026-09-16T15:00:00.000Z",
      idempotencyKey: crypto.randomUUID()
    });
  assert.equal(unauthRes.status, 403);

  // Verify balance unaffected
  const summaryF = await request
    .get(`/api/v1/cashiers/${cashierId}/summary`)
    .set("Authorization", `Bearer ${ownerToken}`);
  assert.equal(Number(summaryF.body.data.currentBalance), 145000);

  // -------------------------------------------------------------
  // Scenario G — Cross-Tenant Attack
  // User from Tenant B attempts Add Funds on Cashier from Tenant A
  // Expected: 404 (or 403) without disclosing data
  // -------------------------------------------------------------
  const tenantB = await registerTenant();
  const crossTenantRes = await request
    .post(`/api/v1/cashiers/${cashierId}/funds`)
    .set("Authorization", `Bearer ${tenantB.token}`)
    .send({
      sourceType: "OWNER_CONTRIBUTION",
      sourceName: "Cross Tenant Attack",
      amount: 5000,
      transactionDate: "2026-09-16T15:00:00.000Z",
      idempotencyKey: crypto.randomUUID()
    });
  assert.equal(crossTenantRes.status, 404);

  // -------------------------------------------------------------
  // Plant Scope Security
  // Manager assigned ONLY to Plant B attempts Add Funds on Cashier at Plant A
  // Expected: 403 Forbidden
  // -------------------------------------------------------------
  const managerRole = await prisma.role.findFirstOrThrow({
    where: { tenantId, name: "Manager" }
  });
  const plantBManager = await prisma.user.create({
    data: {
      tenantId,
      fullName: "Plant B Manager",
      mobile: "9" + Math.floor(100000000 + Math.random() * 900000000).toString(),
      email: `mgr-b-${Date.now()}@example.com`,
      passwordHash: "hash",
      roleId: managerRole.id
    }
  });
  await prisma.userPlant.create({
    data: { tenantId, userId: plantBManager.id, plantId: plantB.id, isActive: true }
  });
  const sessionMgrB = await prisma.session.create({
    data: {
      tenantId,
      userId: plantBManager.id,
      status: "ACTIVE",
      refreshTokenId: crypto.randomUUID(),
      expiresAt: new Date(Date.now() + 86400000)
    }
  });
  const managerBToken = signAccessToken({
    sub: plantBManager.id,
    tenantId,
    roleId: managerRole.id,
    roleName: "Manager",
    sessionId: sessionMgrB.id
  });

  const plantScopeRes = await request
    .post(`/api/v1/cashiers/${cashierId}/funds`)
    .set("Authorization", `Bearer ${managerBToken}`)
    .send({
      sourceType: "ACCOUNT_TRANSFER",
      sourceName: "Plant B Transfer",
      amount: 10000,
      transactionDate: "2026-09-16T15:00:00.000Z",
      idempotencyKey: crypto.randomUUID()
    });
  assert.equal(plantScopeRes.status, 403);

  // -------------------------------------------------------------
  // Inactive Cashier Rejection
  // Deactivated cashier must not accept funds
  // -------------------------------------------------------------
  await prisma.cashier.update({
    where: { id: cashierId },
    data: { isActive: false }
  });

  const inactiveRes = await request
    .post(`/api/v1/cashiers/${cashierId}/funds`)
    .set("Authorization", `Bearer ${ownerToken}`)
    .send({
      sourceType: "OTHER_RECEIPT",
      sourceName: "Asset Sale",
      amount: 5000,
      transactionDate: "2026-09-16T16:00:00.000Z",
      remarks: "Old equipment sold",
      idempotencyKey: crypto.randomUUID()
    });
  assert.equal(inactiveRes.status, 400);

  // Re-activate for remaining checks
  await prisma.cashier.update({
    where: { id: cashierId },
    data: { isActive: true }
  });

  // -------------------------------------------------------------
  // Request Validation Tests
  // -------------------------------------------------------------
  // Negative amount
  const negRes = await request
    .post(`/api/v1/cashiers/${cashierId}/funds`)
    .set("Authorization", `Bearer ${ownerToken}`)
    .send({
      sourceType: "OWNER_CONTRIBUTION",
      sourceName: "Test",
      amount: -500,
      transactionDate: "2026-09-16T16:00:00.000Z",
      idempotencyKey: crypto.randomUUID()
    });
  assert.equal(negRes.status, 422);

  // Zero amount
  const zeroRes = await request
    .post(`/api/v1/cashiers/${cashierId}/funds`)
    .set("Authorization", `Bearer ${ownerToken}`)
    .send({
      sourceType: "OWNER_CONTRIBUTION",
      sourceName: "Test",
      amount: 0,
      transactionDate: "2026-09-16T16:00:00.000Z",
      idempotencyKey: crypto.randomUUID()
    });
  assert.equal(zeroRes.status, 422);

  // Invalid source type
  const badSourceRes = await request
    .post(`/api/v1/cashiers/${cashierId}/funds`)
    .set("Authorization", `Bearer ${ownerToken}`)
    .send({
      sourceType: "INVALID_SOURCE",
      sourceName: "Test",
      amount: 1000,
      transactionDate: "2026-09-16T16:00:00.000Z",
      idempotencyKey: crypto.randomUUID()
    });
  assert.equal(badSourceRes.status, 422);

  // OTHER_RECEIPT requires remarks
  const otherNoRemarksRes = await request
    .post(`/api/v1/cashiers/${cashierId}/funds`)
    .set("Authorization", `Bearer ${ownerToken}`)
    .send({
      sourceType: "OTHER_RECEIPT",
      sourceName: "Scrap",
      amount: 2000,
      transactionDate: "2026-09-16T16:00:00.000Z",
      remarks: "   ",
      idempotencyKey: crypto.randomUUID()
    });
  assert.equal(otherNoRemarksRes.status, 422);

  // Concurrent duplicate submissions (race condition safety)
  const concurrentKey = crypto.randomUUID();
  const concurrentPayload = {
    sourceType: "OTHER_RECEIPT" as const,
    sourceName: "Old Scrap Sale",
    amount: 5000,
    transactionDate: "2026-09-16T16:30:00.000Z",
    remarks: "Scrap metal sold to recycler",
    idempotencyKey: concurrentKey
  };

  const [concRes1, concRes2] = await Promise.all([
    request
      .post(`/api/v1/cashiers/${cashierId}/funds`)
      .set("Authorization", `Bearer ${ownerToken}`)
      .send(concurrentPayload),
    request
      .post(`/api/v1/cashiers/${cashierId}/funds`)
      .set("Authorization", `Bearer ${ownerToken}`)
      .send(concurrentPayload)
  ]);

  // Both should return valid HTTP statuses (201 or 200), and only one ledger entry must be created
  assert.ok(concRes1.status === 201 || concRes1.status === 200);
  assert.ok(concRes2.status === 201 || concRes2.status === 200);
  assert.equal(
    (concRes1.body.data.duplicate ? 1 : 0) + (concRes2.body.data.duplicate ? 1 : 0),
    1,
    "Exactly one response should be marked as duplicate"
  );

  // -------------------------------------------------------------
  // Cashier Handover Flow Compatibility
  // Handing over funds from this cashier to another cashier
  // -------------------------------------------------------------
  const recipientUser = await prisma.user.create({
    data: {
      tenantId,
      fullName: "Recipient Cashier",
      mobile: "9" + Math.floor(100000000 + Math.random() * 900000000).toString(),
      email: `recip-${Date.now()}@example.com`,
      passwordHash: "hash",
      roleId: (await prisma.role.findFirstOrThrow({ where: { tenantId, name: "Cashier" } })).id
    }
  });

  const recipientCashier = await prisma.cashier.create({
    data: {
      tenantId,
      userId: recipientUser.id,
      plantId: plantA.id,
      openingBalance: 0,
      isActive: true,
      createdBy: ownerUserId
    }
  });

  const handoverRes = await request
    .post("/api/v1/cashiers/handovers")
    .set("Authorization", `Bearer ${ownerToken}`)
    .send({
      cashierId,
      amount: 50000,
      receivedByUserId: recipientUser.id,
      handoverDate: new Date().toISOString(),
      remarks: "Shift handover"
    });
  assert.equal(handoverRes.status, 201);

  // Verify recipient received credit
  const recipientSummary = await request
    .get(`/api/v1/cashiers/${recipientCashier.id}/summary`)
    .set("Authorization", `Bearer ${ownerToken}`);
  assert.equal(Number(recipientSummary.body.data.currentBalance), 50000);

  // Verify sender balance decremented by 50,000
  const finalSummary = await request
    .get(`/api/v1/cashiers/${cashierId}/summary`)
    .set("Authorization", `Bearer ${ownerToken}`);
  // 145,000 (before) + 5,000 (scrap) - 50,000 (handover) = 100,000
  assert.equal(Number(finalSummary.body.data.currentBalance), 100000);
});
