import test from "node:test";
import assert from "node:assert/strict";
import { createExpenseSchema, updateExpenseSchema } from "../../src/modules/expense/validator/expense.validator";

test("unit: expense create validator accepts valid payload", () => {
  const parsed = createExpenseSchema.parse({
    body: {
      plantId: "11111111-1111-1111-1111-111111111111",
      categoryId: "22222222-2222-2222-2222-222222222222",
      amount: 1200,
      expenseDate: new Date().toISOString(),
      paymentMethod: "UPI",
      paymentTimestamp: new Date().toISOString(),
      paymentNotes: "upi ref 9981",
      notes: "diesel refill",
      idempotencyKey: "expense-idem-12345"
    },
    params: {},
    query: {}
  });

  assert.equal(parsed.body.paymentMethod, "UPI");
});

test("unit: expense update validator requires at least one field besides idempotency", () => {
  assert.throws(
    () =>
      updateExpenseSchema.parse({
        body: { idempotencyKey: "expense-update-12345" },
        params: { id: "33333333-3333-3333-3333-333333333333" },
        query: {}
      }),
    /At least one expense field must be updated/
  );
});
