import assert from "node:assert/strict";
import test from "node:test";
import { addCashierFundsSchema } from "../../src/modules/cashier/validator/cashier.validator";

const CASHIER_ID = "11111111-1111-4111-8111-111111111111";
const IDEMPOTENCY_KEY = "22222222-2222-4222-8222-222222222222";

function payload(overrides: Record<string, unknown> = {}) {
  return {
    body: {
      sourceType: "OWNER_CONTRIBUTION",
      sourceName: "Owner",
      amount: 50000,
      transactionDate: "2026-09-16T12:00:00.000Z",
      idempotencyKey: IDEMPOTENCY_KEY,
      ...overrides
    },
    params: { id: CASHIER_ID },
    query: {}
  };
}

test("cashier funding validator accepts approved two-decimal money", () => {
  const result = addCashierFundsSchema.safeParse(payload({ amount: 100.12 }));
  assert.equal(result.success, true);
});

test("cashier funding validator rejects money with more than two decimals", () => {
  const result = addCashierFundsSchema.safeParse(payload({ amount: 100.123 }));
  assert.equal(result.success, false);
  if (!result.success) {
    assert.equal(
      result.error.issues.some((issue) => issue.path.join(".") === "body.amount" && issue.message.includes("two decimal")),
      true
    );
  }
});

test("cashier funding validator requires meaningful notes for Other Source", () => {
  const result = addCashierFundsSchema.safeParse(
    payload({ sourceType: "OTHER_RECEIPT", sourceName: "Refund", remarks: "" })
  );
  assert.equal(result.success, false);
  if (!result.success) {
    assert.equal(
      result.error.issues.some((issue) => issue.path.join(".") === "body.remarks"),
      true
    );
  }
});

test("cashier funding validator requires a UUID idempotency key", () => {
  const result = addCashierFundsSchema.safeParse(payload({ idempotencyKey: "not-a-uuid" }));
  assert.equal(result.success, false);
});
