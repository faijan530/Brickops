import test from "node:test";
import assert from "node:assert/strict";
import { createVendorSchema } from "../../src/modules/vendor/validator/vendor.validator";
import { createVendorPaymentSchema } from "../../src/modules/vendor-payment/validator/vendor-payment.validator";

test("unit: create vendor schema validates gstin/mobile and required name", () => {
  const result = createVendorSchema.safeParse({
    body: { name: "A", mobile: "123", gstin: "bad" },
    params: {},
    query: {}
  });

  assert.equal(result.success, false);
});

test("unit: create vendor payment schema rejects invalid method/amount", () => {
  const result = createVendorPaymentSchema.safeParse({
    body: {
      vendorId: "not-a-uuid",
      amount: -10,
      paymentMethod: "CARD",
      paymentDate: "bad"
    },
    params: {},
    query: {}
  });

  assert.equal(result.success, false);
});
