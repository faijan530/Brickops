import test from "node:test";
import assert from "node:assert/strict";
import supertest from "supertest";
import { app } from "../../src/app";
import { prisma } from "../../src/core/prisma/client";
import { signAccessToken } from "../../src/modules/auth/utils/jwt";

const registerTenant = async () => {
  const request = supertest(app);
  const mobile = "9" + Math.floor(100000000 + Math.random() * 900000000).toString();
  const response = await request.post("/api/v1/auth/register").send({
    businessName: `Cashier Test Biz ${Date.now()}`,
    ownerName: "Cashier Owner",
    mobile,
    password: "Password@123"
  });

  if (response.status !== 201) throw new Error(`register failed: ${response.status}`);
  return {
    request,
    token: response.body.data.accessToken as string,
    tenantId: response.body.data.tenant.id as string,
    userId: response.body.data.user.id as string
  };
};

test("integration: cashier lifecycle - CRUD, payment, expense, reversal & cancellations", async () => {
  const { request, token, tenantId, userId } = await registerTenant();

  // Create two plants
  const plantA = await prisma.plant.create({
    data: { tenantId, name: `Plant A ${Date.now()}`, address: "A", state: "MP", district: "Rewa", status: "ACTIVE" }
  });
  const plantB = await prisma.plant.create({
    data: { tenantId, name: `Plant B ${Date.now()}`, address: "B", state: "MP", district: "Satna", status: "ACTIVE" }
  });

  // Assign user to Plant A
  await prisma.userPlant.create({ data: { tenantId, userId, plantId: plantA.id, isActive: true } });

  // 1. Create Cashier at Plant A (should succeed because user has access to Plant A)
  const cashierRes = await request
    .post("/api/v1/cashiers")
    .set("Authorization", `Bearer ${token}`)
    .send({
      userId,
      plantId: plantA.id,
      openingBalance: 1000.5,
      isActive: true
    });
  assert.equal(cashierRes.status, 201);
  const cashierId = cashierRes.body.data.id as string;

  // Verify Opening Balance Ledger Entry exists
  const openingLedger = await prisma.cashierLedger.findFirst({
    where: { tenantId, cashierId, transactionType: "OPENING_BALANCE" }
  });
  assert.ok(openingLedger);
  assert.equal(Number(openingLedger.creditAmount), 1000.5);
  assert.equal(Number(openingLedger.debitAmount), 0);
  assert.equal(openingLedger.status, "ACTIVE");

  // Verify list cashiers
  const listRes = await request.get("/api/v1/cashiers").set("Authorization", `Bearer ${token}`);
  assert.equal(listRes.status, 200);
  const foundCashier = listRes.body.data.find((c: any) => c.id === cashierId);
  assert.ok(foundCashier);
  assert.equal(Number(foundCashier.openingBalance), 1000.5);
  assert.equal(Number(foundCashier.currentBalance), 1000.5);

  // 2. Customer Payment Integration
  // Create a customer
  const customer = await prisma.customer.create({
    data: { tenantId, name: `Customer ${Date.now()}`, mobile: "9988776655", status: "ACTIVE" }
  });

  // Create an outstanding sale for customer at Plant A
  const sale = await prisma.sale.create({
    data: {
      tenantId,
      customerId: customer.id,
      plantId: plantA.id,
      invoiceNumber: `INV-${Date.now()}`,
      salesDate: new Date(),
      subtotalAmount: 500,
      taxableAmount: 500,
      gstAmount: 0,
      totalAmount: 500,
      dueAmount: 500,
      paidAmount: 0,
      salesStatus: "COMPLETED",
      paymentStatus: "DUE",
      createdBy: userId
    }
  });

  // Create a customer ledger debit entry for outstanding balance
  await prisma.customerLedger.create({
    data: {
      tenantId,
      customerId: customer.id,
      referenceId: sale.id,
      referenceType: "SALE",
      entryType: "SALE",
      debit: 500,
      credit: 0,
      balanceAfter: 500,
      createdBy: userId
    }
  });

  // Post payment with cashierId
  const paymentRes = await request
    .post("/api/v1/customer-payments")
    .set("Authorization", `Bearer ${token}`)
    .send({
      customerId: customer.id,
      amount: 300,
      paymentMethod: "CASH",
      paymentDate: new Date().toISOString(),
      cashierId,
      idempotencyKey: `pay-${Date.now()}`
    });
  assert.equal(paymentRes.status, 201);
  const paymentId = paymentRes.body.data.id as string;

  // Verify Cashier Ledger Credit Entry
  const paymentLedger = await prisma.cashierLedger.findFirst({
    where: { tenantId, cashierId, referenceType: "CUSTOMER_PAYMENT", referenceId: paymentId }
  });
  assert.ok(paymentLedger);
  assert.equal(Number(paymentLedger.creditAmount), 300);
  assert.equal(Number(paymentLedger.debitAmount), 0);
  assert.equal(paymentLedger.status, "ACTIVE");

  // Verify Summary / Current Balance (Opening: 1000.5 + Credit: 300 = 1300.5)
  const summaryRes1 = await request
    .get(`/api/v1/cashiers/${cashierId}/summary`)
    .set("Authorization", `Bearer ${token}`);
  assert.equal(summaryRes1.status, 200);
  assert.equal(Number(summaryRes1.body.data.currentBalance), 1300.5);

  // 3. Payment Reversal Integration
  const reverseRes = await request
    .post(`/api/v1/customer-payments/${paymentId}/reverse`)
    .set("Authorization", `Bearer ${token}`)
    .send({
      customerId: customer.id,
      reason: "Incorrect amount entered"
    });
  assert.equal(reverseRes.status, 200);

  // Verify Original Ledger Entry is now REVERSED
  const originalUpdated = await prisma.cashierLedger.findUniqueOrThrow({
    where: { id: paymentLedger.id }
  });
  assert.equal(originalUpdated.status, "REVERSED");

  // Verify Reversal Ledger Entry exists, type CUSTOMER_PAYMENT_REVERSAL, status REVERSED, debit 300
  const reversalLedger = await prisma.cashierLedger.findFirst({
    where: {
      tenantId,
      cashierId,
      transactionType: "CUSTOMER_PAYMENT_REVERSAL",
      referenceType: "CUSTOMER_PAYMENT",
      referenceId: paymentId
    }
  });
  assert.ok(reversalLedger);
  assert.equal(Number(reversalLedger.debitAmount), 300);
  assert.equal(Number(reversalLedger.creditAmount), 0);
  assert.equal(reversalLedger.status, "REVERSED");

  // Verify Current Balance went back to 1000.5 (Original is reversed, reversal is reversed, so active ledger ignores both)
  const summaryRes2 = await request
    .get(`/api/v1/cashiers/${cashierId}/summary`)
    .set("Authorization", `Bearer ${token}`);
  assert.equal(Number(summaryRes2.body.data.currentBalance), 1000.5);

  // 4. Expense Integration
  // Create expense category
  const categoryRes = await request
    .post("/api/v1/expense-categories")
    .set("Authorization", `Bearer ${token}`)
    .send({ name: `Category ${Date.now()}` });
  assert.equal(categoryRes.status, 201);
  const categoryId = categoryRes.body.data.id as string;

  // Post expense with cashierId
  const expenseRes = await request
    .post("/api/v1/expenses")
    .set("Authorization", `Bearer ${token}`)
    .send({
      plantId: plantA.id,
      categoryId,
      amount: 400.5,
      expenseDate: new Date().toISOString(),
      cashierId,
      idempotencyKey: `exp-${Date.now()}`
    });
  assert.equal(expenseRes.status, 201);
  const expenseId = expenseRes.body.data.id as string;

  // Verify Cashier Ledger Debit Entry
  const expenseLedger = await prisma.cashierLedger.findFirst({
    where: { tenantId, cashierId, referenceType: "EXPENSE", referenceId: expenseId }
  });
  assert.ok(expenseLedger);
  assert.equal(Number(expenseLedger.debitAmount), 400.5);
  assert.equal(Number(expenseLedger.creditAmount), 0);
  assert.equal(expenseLedger.status, "ACTIVE");

  // Verify Current Balance (1000.5 - 400.5 = 600)
  const summaryRes3 = await request
    .get(`/api/v1/cashiers/${cashierId}/summary`)
    .set("Authorization", `Bearer ${token}`);
  assert.equal(Number(summaryRes3.body.data.currentBalance), 600);

  // 5. Expense Cancellation Integration
  const cancelRes = await request
    .patch(`/api/v1/expenses/${expenseId}`)
    .set("Authorization", `Bearer ${token}`)
    .send({
      status: "CANCELLED",
      idempotencyKey: `exp-cancel-${Date.now()}`
    });
  assert.equal(cancelRes.status, 200);

  // Verify Original Expense Ledger entry is REVERSED
  const expenseUpdated = await prisma.cashierLedger.findUniqueOrThrow({
    where: { id: expenseLedger.id }
  });
  assert.equal(expenseUpdated.status, "REVERSED");

  // Verify Reversal Expense Ledger entry exists, type EXPENSE_REVERSAL, status REVERSED, credit 400.5
  const expenseReversalLedger = await prisma.cashierLedger.findFirst({
    where: {
      tenantId,
      cashierId,
      transactionType: "EXPENSE_REVERSAL",
      referenceType: "EXPENSE",
      referenceId: expenseId
    }
  });
  assert.ok(expenseReversalLedger);
  assert.equal(Number(expenseReversalLedger.creditAmount), 400.5);
  assert.equal(Number(expenseReversalLedger.debitAmount), 0);
  assert.equal(expenseReversalLedger.status, "REVERSED");

  // Verify Current Balance returned to 1000.5
  const summaryRes4 = await request
    .get(`/api/v1/cashiers/${cashierId}/summary`)
    .set("Authorization", `Bearer ${token}`);
  assert.equal(Number(summaryRes4.body.data.currentBalance), 1000.5);

  // 6. Plant Access Isolation Validation
  // Try to create cashier at Plant B (should fail with 403 since user is only assigned to Plant A)
  const forbiddenCashier = await request
    .post("/api/v1/cashiers")
    .set("Authorization", `Bearer ${token}`)
    .send({
      userId,
      plantId: plantB.id,
      openingBalance: 100,
      isActive: true
    });
  assert.equal(forbiddenCashier.status, 403);
});

test("integration: cashier hardening & regression", async () => {
  const { request, token, tenantId, userId } = await registerTenant();

  // Create two plants
  const plantA = await prisma.plant.create({
    data: { tenantId, name: `Plant A ${Date.now()}`, address: "A", state: "MP", district: "Rewa", status: "ACTIVE" }
  });
  const plantB = await prisma.plant.create({
    data: { tenantId, name: `Plant B ${Date.now()}`, address: "B", state: "MP", district: "Satna", status: "ACTIVE" }
  });

  // Assign user to Plant A
  await prisma.userPlant.create({ data: { tenantId, userId, plantId: plantA.id, isActive: true } });

  // Create Cashier at Plant A
  const cashierRes = await request
    .post("/api/v1/cashiers")
    .set("Authorization", `Bearer ${token}`)
    .send({
      userId,
      plantId: plantA.id,
      openingBalance: 5000,
      isActive: true
    });
  assert.equal(cashierRes.status, 201);
  const cashierId = cashierRes.body.data.id as string;

  // 1. Cash versus digital behavior
  const customer = await prisma.customer.create({
    data: { tenantId, name: `Customer ${Date.now()}`, mobile: "9876543210", status: "ACTIVE" }
  });

  const sale = await prisma.sale.create({
    data: {
      tenantId,
      customerId: customer.id,
      plantId: plantA.id,
      invoiceNumber: `INV-2-${Date.now()}`,
      salesDate: new Date(),
      subtotalAmount: 5000,
      taxableAmount: 5000,
      gstAmount: 0,
      totalAmount: 5000,
      dueAmount: 5000,
      paidAmount: 0,
      salesStatus: "COMPLETED",
      paymentStatus: "DUE",
      createdBy: userId
    }
  });

  await prisma.customerLedger.create({
    data: {
      tenantId,
      customerId: customer.id,
      referenceId: sale.id,
      referenceType: "SALE",
      entryType: "SALE",
      debit: 5000,
      credit: 0,
      balanceAfter: 5000,
      createdBy: userId
    }
  });

  // Post UPI payment with cashier (should affect balance and create ledger)
  const upiPaymentRes = await request
    .post("/api/v1/customer-payments")
    .set("Authorization", `Bearer ${token}`)
    .send({
      customerId: customer.id,
      amount: 1000,
      paymentMethod: "UPI",
      paymentDate: new Date().toISOString(),
      cashierId,
      idempotencyKey: `pay-upi-${Date.now()}`
    });
  assert.equal(upiPaymentRes.status, 201);
  const upiPaymentId = upiPaymentRes.body.data.id as string;

  // Verify ledger entry is created for UPI payment
  const upiLedger = await prisma.cashierLedger.findFirst({
    where: { tenantId, cashierId, referenceId: upiPaymentId }
  });
  assert.ok(upiLedger);
  assert.equal(Number(upiLedger.creditAmount), 1000);

  // Post CASH payment with cashier (should affect balance)
  const cashPaymentRes = await request
    .post("/api/v1/customer-payments")
    .set("Authorization", `Bearer ${token}`)
    .send({
      customerId: customer.id,
      amount: 2000,
      paymentMethod: "CASH",
      paymentDate: new Date().toISOString(),
      cashierId,
      idempotencyKey: `pay-cash-${Date.now()}`
    });
  assert.equal(cashPaymentRes.status, 201);
  const cashPaymentId = cashPaymentRes.body.data.id as string;

  // Verify ledger entry exists for CASH payment
  const cashLedger = await prisma.cashierLedger.findFirst({
    where: { tenantId, cashierId, referenceId: cashPaymentId }
  });
  assert.ok(cashLedger);
  assert.equal(Number(cashLedger.creditAmount), 2000);

  // Balance should be opening (5000) + UPI (1000) + CASH credit (2000) = 8000
  const summaryRes1 = await request
    .get(`/api/v1/cashiers/${cashierId}/summary`)
    .set("Authorization", `Bearer ${token}`);
  assert.equal(Number(summaryRes1.body.data.currentBalance), 8000);

  // 2. Expense update restrictions
  const categoryRes = await request
    .post("/api/v1/expense-categories")
    .set("Authorization", `Bearer ${token}`)
    .send({ name: `Category ${Date.now()}` });
  assert.equal(categoryRes.status, 201);
  const categoryId = categoryRes.body.data.id as string;

  const expenseRes = await request
    .post("/api/v1/expenses")
    .set("Authorization", `Bearer ${token}`)
    .send({
      plantId: plantA.id,
      categoryId,
      amount: 500,
      paymentMethod: "CASH",
      expenseDate: new Date().toISOString(),
      cashierId,
      idempotencyKey: `exp-${Date.now()}`
    });
  assert.equal(expenseRes.status, 201);
  const expenseId = expenseRes.body.data.id as string;

  // Attempt to update expense amount (should fail)
  const badUpdateRes = await request
    .patch(`/api/v1/expenses/${expenseId}`)
    .set("Authorization", `Bearer ${token}`)
    .send({
      amount: 600,
      idempotencyKey: `exp-update-${Date.now()}`
    });
  assert.equal(badUpdateRes.status, 400);
  assert.equal(badUpdateRes.body.error.code, "EXPENSE_UPDATE_RESTRICTED");

  // Balance: 8000 - 500 = 7500
  const summaryRes2 = await request
    .get(`/api/v1/cashiers/${cashierId}/summary`)
    .set("Authorization", `Bearer ${token}`);
  assert.equal(Number(summaryRes2.body.data.currentBalance), 7500);

  // 3. Cash Handover to another cashier
  const recipientUser = await prisma.user.create({
    data: {
      tenantId,
      fullName: "Mujahid Recipient",
      mobile: "9" + Math.floor(100000000 + Math.random() * 900000000).toString(),
      email: `recipient-${Date.now()}@example.com`,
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
      createdBy: userId
    }
  });

  const handoverRes = await request
    .post("/api/v1/cashiers/handovers")
    .set("Authorization", `Bearer ${token}`)
    .send({
      cashierId,
      amount: 1500,
      receivedByUserId: recipientUser.id,
      handoverDate: new Date().toISOString(),
      remarks: "Handover to Mujahid"
    });
  assert.equal(handoverRes.status, 201);
  const handoverId = handoverRes.body.data.id as string;

  // Verify CashHandover record exists
  const handoverRecord = await prisma.cashHandover.findUnique({
    where: { id: handoverId }
  });
  assert.ok(handoverRecord);
  assert.equal(Number(handoverRecord.amount), 1500);

  // Verify debit ledger entry exists on sender cashier
  const handoverLedger = await prisma.cashierLedger.findFirst({
    where: { tenantId, cashierId, referenceType: "CASH_HANDOVER", referenceId: handoverId }
  });
  assert.ok(handoverLedger);
  assert.equal(Number(handoverLedger.debitAmount), 1500);

  // Verify credit ledger entry exists on recipient cashier
  const recipientLedger = await prisma.cashierLedger.findFirst({
    where: { tenantId, cashierId: recipientCashier.id, referenceType: "CASH_HANDOVER", referenceId: handoverId }
  });
  assert.ok(recipientLedger);
  assert.equal(Number(recipientLedger.creditAmount), 1500);

  // Balance of sender: 7500 - 1500 = 6000
  const summaryRes3 = await request
    .get(`/api/v1/cashiers/${cashierId}/summary`)
    .set("Authorization", `Bearer ${token}`);
  assert.equal(Number(summaryRes3.body.data.currentBalance), 6000);

  // Balance of recipient: 0 + 1500 = 1500
  const recipientSummary = await request
    .get(`/api/v1/cashiers/${recipientCashier.id}/summary`)
    .set("Authorization", `Bearer ${token}`);
  assert.equal(Number(recipientSummary.body.data.currentBalance), 1500);

  // 4. Accountant Role Access Verification
  const accountantRole = await prisma.role.findFirstOrThrow({
    where: { tenantId, name: "Accountant" }
  });

  // Assign the role "Accountant" directly to the owner user
  await prisma.user.update({
    where: { id: userId },
    data: { roleId: accountantRole.id }
  });

  const activeSession = await prisma.session.findFirstOrThrow({
    where: { userId, status: "ACTIVE" }
  });

  const accountantToken = signAccessToken({
    sub: userId,
    tenantId,
    roleId: accountantRole.id,
    roleName: "Accountant",
    sessionId: activeSession.id
  });

  // Verify Accountant can list cashiers, get summary and ledger
  const listRes = await request.get("/api/v1/cashiers").set("Authorization", `Bearer ${accountantToken}`);
  assert.equal(listRes.status, 200);

  const statsRes = await request.get(`/api/v1/cashiers/${cashierId}/summary`).set("Authorization", `Bearer ${accountantToken}`);
  assert.equal(statsRes.status, 200);

  const ledgerRes = await request.get(`/api/v1/cashiers/${cashierId}/ledger`).set("Authorization", `Bearer ${accountantToken}`);
  assert.equal(ledgerRes.status, 200);

  // Verify Accountant cannot create cashiers
  const failCreate = await request
    .post("/api/v1/cashiers")
    .set("Authorization", `Bearer ${accountantToken}`)
    .send({
      userId,
      plantId: plantA.id,
      openingBalance: 100,
      isActive: true
    });
  assert.equal(failCreate.status, 403);
});
