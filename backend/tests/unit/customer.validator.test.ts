import test from "node:test";
import assert from "node:assert/strict";
import { createCustomerSchema, updateCustomerSchema } from "../../src/modules/customer/validator/customer.validator";

test("unit: customer create validator accepts extended fields", () => {
  const parsed = createCustomerSchema.parse({
    body: { name: "A1 Traders", mobile: "9876543210", gstin: "23ABCDE1234F1Z5", deliveryNotes: "morning", transportNotes: "truck", creditLimit: 12000, notes: "priority", idempotencyKey: "idem-customer-12345" },
    params: {},
    query: {}
  });
  assert.equal(parsed.body.name, "A1 Traders");
});

test("unit: customer update validator accepts status and idempotency", () => {
  const parsed = updateCustomerSchema.parse({
    body: { status: "INACTIVE", idempotencyKey: "idem-update-12345" },
    params: { id: "11111111-1111-1111-1111-111111111111" },
    query: {}
  });
  assert.equal(parsed.body.status, "INACTIVE");
});
