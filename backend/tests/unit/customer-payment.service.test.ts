import test from "node:test";
import assert from "node:assert/strict";
import { CustomerPaymentService } from "../../src/modules/customer-payment/service/customer-payment.service";

test("unit: customer payment rejects non-positive amount", async () => {
  const service = new CustomerPaymentService() as any;
  service.repo = {
    findCustomer: async () => ({ id: "c1", status: "ACTIVE" }),
    createPaymentWithLedgerAndSummary: async () => ({ payment: { id: "p1" }, reused: false })
  };

  await assert.rejects(
    service.create({
      tenantId: "t1",
      userId: "u1",
      customerId: "c1",
      amount: 0,
      paymentMethod: "CASH",
      paymentDate: new Date().toISOString()
    }),
    /Amount must be greater than zero/
  );
});

test("unit: customer payment reuses idempotent replay result", async () => {
  const service = new CustomerPaymentService() as any;
  service.repo = {
    findCustomer: async () => ({ id: "c1", status: "ACTIVE" }),
    createPaymentWithLedgerAndSummary: async () => ({ payment: { id: "p-existing" }, reused: true })
  };

  const result = await service.create({
    tenantId: "t1",
    userId: "u1",
    customerId: "c1",
    amount: 100,
    paymentMethod: "UPI",
    paymentDate: new Date().toISOString(),
    idempotencyKey: "idem-1"
  });

  assert.equal(result.reused, true);
  assert.equal(result.payment.id, "p-existing");
});

test("unit: customer payment reversal requires a reason", async () => {
  const service = new CustomerPaymentService() as any;
  service.repo = {
    findCustomer: async () => ({ id: "c1", status: "ACTIVE" }),
    reverseWithFinancials: async () => ({ payment: { id: "p1" } })
  };

  await assert.rejects(
    service.reverse({
      tenantId: "t1",
      userId: "u1",
      customerId: "c1",
      paymentId: "p1",
      reason: "   "
    }),
    /Reversal reason is required/
  );
});
