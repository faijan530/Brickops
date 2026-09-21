import assert from "node:assert/strict";
import test from "node:test";
import { prisma } from "../../src/core/prisma/client";
import { registerTenant } from "../helpers/vendor-test.utils";

async function financialState(tenantId: string, customerId: string, plantId: string, brickSizeId: string) {
  const [ledgerCount, saleCount, paymentCount, summary, stock] = await Promise.all([
    prisma.customerLedger.count({ where: { tenantId, customerId } }),
    prisma.sale.count({ where: { tenantId, customerId } }),
    prisma.customerPayment.count({ where: { tenantId, customerId } }),
    prisma.customerAccountSummary.findFirst({ where: { tenantId, customerId } }),
    prisma.finishedGoodsStock.findUnique({
      where: {
        tenantId_plantId_brickSizeId: {
          tenantId,
          plantId,
          brickSizeId
        }
      }
    })
  ]);
  return {
    ledgerCount,
    saleCount,
    paymentCount,
    currentOutstanding: String(summary?.currentOutstanding ?? "0"),
    availableAdvance: String(summary?.availableAdvance ?? "0"),
    totalSales: String(summary?.totalSales ?? "0"),
    totalReceived: String(summary?.totalReceived ?? "0"),
    stock: String(stock?.availableQuantity ?? "0")
  };
}

function assertFinancialStateEqual(actual: Awaited<ReturnType<typeof financialState>>, expected: Awaited<ReturnType<typeof financialState>>) {
  assert.deepEqual(actual, expected);
}

async function recordShare(
  owner: Awaited<ReturnType<typeof registerTenant>>,
  type: "INVOICE" | "STATEMENT" | "PAYMENT_RECEIPT" | "OUTSTANDING_REMINDER",
  entityId: string
) {
  const response = await owner.request
    .post("/api/v1/customer-communications/share-started")
    .set("Authorization", `Bearer ${owner.token}`)
    .send({ type, entityId });
  assert.equal(response.status, 200, JSON.stringify(response.body));
  assert.equal(response.body.data.deliveryStatus, "UNKNOWN_NATIVE_SHARE");
  assert.match(response.body.data.eventName, /_share_started$/);
  return response;
}

test("integration: W-R02 real customer communication lifecycle is truthful and financially side-effect free", async () => {
  const owner = await registerTenant();

  const plant = await prisma.plant.create({
    data: {
      tenantId: owner.tenantId,
      name: `W-R02 Plant ${Date.now()}`,
      address: "Industrial Area",
      state: "Maharashtra",
      district: "Pune",
      status: "ACTIVE"
    }
  });
  const brick = await prisma.brickSize.create({
    data: {
      tenantId: owner.tenantId,
      name: `W-R02 8 Inch Brick ${Date.now()}`,
      sizeLabel: "8 Inch",
      status: "ACTIVE"
    }
  });
  await prisma.finishedGoodsStock.create({
    data: {
      tenantId: owner.tenantId,
      plantId: plant.id,
      brickSizeId: brick.id,
      availableQuantity: 1000
    }
  });

  // No-phone customer intentionally verifies generic WhatsApp fallback metadata.
  const customerResponse = await owner.request
    .post("/api/v1/customers")
    .set("Authorization", `Bearer ${owner.token}`)
    .send({
      name: `W-R02 Buyer ${Date.now()}`,
      address: "Pune, Maharashtra"
    });
  assert.equal(customerResponse.status, 201, JSON.stringify(customerResponse.body));
  const customerId = customerResponse.body.data.id as string;

  // 1) Credit sale.
  const sale = await owner.request
    .post("/api/v1/sales")
    .set("Authorization", `Bearer ${owner.token}`)
    .send({
      plantId: plant.id,
      customerId,
      salesDate: new Date().toISOString(),
      invoiceType: "NON_GST",
      receivedAmount: 0,
      transportCharge: 10,
      idempotencyKey: `wr02-sale-${Date.now()}`,
      items: [{ brickSizeId: brick.id, quantity: 10, rate: 9 }]
    });
  assert.equal(sale.status, 201, JSON.stringify(sale.body));
  const saleId = sale.body.data.id as string;
  assert.equal(Number(sale.body.data.totalAmount), 100);

  const initialStatement = await owner.request
    .get(`/api/v1/customer-statements/${customerId}`)
    .set("Authorization", `Bearer ${owner.token}`);
  assert.equal(initialStatement.status, 200, JSON.stringify(initialStatement.body));
  assert.equal(Number(initialStatement.body.data.summary.currentOutstanding), 100);

  // Missing phone still permits reminder preview, but exposes no targeted WA number.
  const noPhoneReminder = await owner.request
    .post("/api/v1/customer-communications/reminder-preview")
    .set("Authorization", `Bearer ${owner.token}`)
    .send({ customerId });
  assert.equal(noPhoneReminder.status, 200, JSON.stringify(noPhoneReminder.body));
  assert.equal(noPhoneReminder.body.data.mobile, null);
  assert.equal(noPhoneReminder.body.data.whatsappMobile, null);
  assert.equal(Number(noPhoneReminder.body.data.outstanding), 100);

  // Legacy/invalid phone also fails safely to generic WhatsApp targeting.
  await prisma.customer.update({ where: { id: customerId }, data: { mobile: "123" } });
  const invalidPhoneReminder = await owner.request
    .post("/api/v1/customer-communications/reminder-preview")
    .set("Authorization", `Bearer ${owner.token}`)
    .send({ customerId });
  assert.equal(invalidPhoneReminder.status, 200, JSON.stringify(invalidPhoneReminder.body));
  assert.equal(invalidPhoneReminder.body.data.whatsappMobile, null);

  // 2) Share invoice + statement + outstanding reminder.
  const beforeInitialShares = await financialState(owner.tenantId, customerId, plant.id, brick.id);

  const invoicePdf = await owner.request
    .get(`/api/v1/invoices/${saleId}/pdf`)
    .set("Authorization", `Bearer ${owner.token}`);
  assert.equal(invoicePdf.status, 200, JSON.stringify(invoicePdf.body));

  const statementPdf = await owner.request
    .get(`/api/v1/customer-statements/${customerId}/pdf`)
    .set("Authorization", `Bearer ${owner.token}`);
  assert.equal(statementPdf.status, 200, JSON.stringify(statementPdf.body));

  await recordShare(owner, "INVOICE", saleId);
  await recordShare(owner, "STATEMENT", customerId);
  await recordShare(owner, "OUTSTANDING_REMINDER", customerId);

  assertFinancialStateEqual(
    await financialState(owner.tenantId, customerId, plant.id, brick.id),
    beforeInitialShares
  );

  // 3) Receive payment.
  const payment = await owner.request
    .post("/api/v1/customer-payments")
    .set("Authorization", `Bearer ${owner.token}`)
    .send({
      customerId,
      amount: 40,
      paymentMethod: "UPI",
      paymentDate: new Date().toISOString(),
      purpose: "AUTO",
      idempotencyKey: `wr02-payment-${Date.now()}`
    });
  assert.equal(payment.status, 201, JSON.stringify(payment.body));
  const paymentId = payment.body.data.id as string;

  const afterPaymentStatement = await owner.request
    .get(`/api/v1/customer-statements/${customerId}`)
    .set("Authorization", `Bearer ${owner.token}`);
  assert.equal(afterPaymentStatement.status, 200, JSON.stringify(afterPaymentStatement.body));
  assert.equal(Number(afterPaymentStatement.body.data.summary.currentOutstanding), 60);

  // 4) Share receipt + updated statement.
  const receipt = await owner.request
    .get(`/api/v1/customer-payments/${paymentId}/receipt`)
    .set("Authorization", `Bearer ${owner.token}`);
  assert.equal(receipt.status, 200, JSON.stringify(receipt.body));
  assert.equal(receipt.body.data.payment.status, "ACTIVE");
  assert.equal(Number(receipt.body.data.currentOutstanding), 60);

  const beforePaymentShares = await financialState(owner.tenantId, customerId, plant.id, brick.id);

  const receiptPdf = await owner.request
    .get(`/api/v1/customer-payments/${paymentId}/receipt/pdf`)
    .set("Authorization", `Bearer ${owner.token}`);
  assert.equal(receiptPdf.status, 200, JSON.stringify(receiptPdf.body));

  await recordShare(owner, "PAYMENT_RECEIPT", paymentId);
  await recordShare(owner, "STATEMENT", customerId);

  assertFinancialStateEqual(
    await financialState(owner.tenantId, customerId, plant.id, brick.id),
    beforePaymentShares
  );

  // 5) Reversed payment remains shareable only as explicitly reversed history.
  const reversed = await owner.request
    .post(`/api/v1/customer-payments/${paymentId}/reverse`)
    .set("Authorization", `Bearer ${owner.token}`)
    .send({ customerId, reason: "W-R02 reversal certification" });
  assert.equal(reversed.status, 200, JSON.stringify(reversed.body));

  const reversedReceipt = await owner.request
    .get(`/api/v1/customer-payments/${paymentId}/receipt`)
    .set("Authorization", `Bearer ${owner.token}`);
  assert.equal(reversedReceipt.status, 200, JSON.stringify(reversedReceipt.body));
  assert.equal(reversedReceipt.body.data.payment.status, "REVERSED");
  assert.equal(Number(reversedReceipt.body.data.currentOutstanding), 100);

  const beforeReversedShare = await financialState(owner.tenantId, customerId, plant.id, brick.id);
  await recordShare(owner, "PAYMENT_RECEIPT", paymentId);
  assertFinancialStateEqual(
    await financialState(owner.tenantId, customerId, plant.id, brick.id),
    beforeReversedShare
  );

  // 6) Cancelled invoice remains historical and shareable without changing finance on share.
  const cancelled = await owner.request
    .post(`/api/v1/sales/${saleId}/cancel`)
    .set("Authorization", `Bearer ${owner.token}`)
    .send({ idempotencyKey: `wr02-cancel-${Date.now()}` });
  assert.equal(cancelled.status, 200, JSON.stringify(cancelled.body));
  assert.equal(cancelled.body.data.salesStatus, "CANCELLED");

  const cancelledInvoice = await owner.request
    .get(`/api/v1/invoices/${saleId}`)
    .set("Authorization", `Bearer ${owner.token}`);
  assert.equal(cancelledInvoice.status, 200, JSON.stringify(cancelledInvoice.body));
  assert.equal(cancelledInvoice.body.data.salesStatus, "CANCELLED");

  const beforeCancelledShare = await financialState(owner.tenantId, customerId, plant.id, brick.id);
  await recordShare(owner, "INVOICE", saleId);
  assertFinancialStateEqual(
    await financialState(owner.tenantId, customerId, plant.id, brick.id),
    beforeCancelledShare
  );

  // 7) Zero due with an advance must not generate a payment reminder.
  const advance = await owner.request
    .post("/api/v1/customer-payments")
    .set("Authorization", `Bearer ${owner.token}`)
    .send({
      customerId,
      amount: 50,
      paymentMethod: "BANK_TRANSFER",
      paymentDate: new Date().toISOString(),
      purpose: "ADVANCE",
      idempotencyKey: `wr02-advance-${Date.now()}`
    });
  assert.equal(advance.status, 201, JSON.stringify(advance.body));

  const summary = await prisma.customerAccountSummary.findFirstOrThrow({
    where: { tenantId: owner.tenantId, customerId }
  });
  assert.equal(Number(summary.currentOutstanding), 0);
  assert.equal(Number(summary.availableAdvance), 50);

  const zeroDueReminder = await owner.request
    .post("/api/v1/customer-communications/reminder-preview")
    .set("Authorization", `Bearer ${owner.token}`)
    .send({ customerId });
  assert.equal(zeroDueReminder.status, 409, JSON.stringify(zeroDueReminder.body));
  assert.equal(zeroDueReminder.body.error.code, "CUSTOMER_NO_OUTSTANDING");

  // Statement sharing is still valid for an advance-balance customer.
  const beforeAdvanceStatementShare = await financialState(owner.tenantId, customerId, plant.id, brick.id);
  await recordShare(owner, "STATEMENT", customerId);
  assertFinancialStateEqual(
    await financialState(owner.tenantId, customerId, plant.id, brick.id),
    beforeAdvanceStatementShare
  );

  // ORDER/CHALLAN remain unavailable rather than fabricating unsupported documents.
  for (const type of ["ORDER", "CHALLAN"] as const) {
    const unavailable = await owner.request
      .post("/api/v1/customer-communications/share-started")
      .set("Authorization", `Bearer ${owner.token}`)
      .send({ type, entityId: customerId });
    assert.equal(unavailable.status, 409, JSON.stringify(unavailable.body));
    assert.equal(unavailable.body.error.code, "COMMUNICATION_SOURCE_UNAVAILABLE");
  }

  // Privacy-safe share analytics: event identity only, never message/phone/amount.
  const shareAudits = await prisma.auditLog.findMany({
    where: {
      tenantId: owner.tenantId,
      userId: owner.userId,
      action: "SHARE_INITIATED"
    },
    orderBy: { createdAt: "asc" }
  });
  assert.ok(shareAudits.length >= 8);
  for (const row of shareAudits) {
    const value = row.newValue as Record<string, unknown> | null;
    assert.ok(value);
    assert.deepEqual(Object.keys(value).sort(), ["eventName"]);
    const serialized = JSON.stringify(value);
    assert.doesNotMatch(serialized, /W-R02 Buyer|123|100\.00|40\.00|50\.00/);
  }
});
