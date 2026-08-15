import test from "node:test";
import assert from "node:assert/strict";
import { createMaterialPurchaseSchema } from "../../src/modules/material-purchase/validator/material-purchase.validator";

test("unit: material purchase schema rejects payment metadata when no cash is paid", () => {
  const result = createMaterialPurchaseSchema.safeParse({
    body: {
      plantId: "11111111-1111-1111-1111-111111111111",
      vendorId: "22222222-2222-2222-2222-222222222222",
      materialId: "33333333-3333-3333-3333-333333333333",
      quantity: 1,
      rate: 100,
      paymentStatus: "PAID",
      paidAmount: 0,
      useAdvance: true,
      advanceApplyAmount: 100,
      paymentMethod: "CASH",
      cashierId: "44444444-4444-4444-4444-444444444444",
      purchaseDate: new Date().toISOString(),
      idempotencyKey: "validator-advance-0001"
    },
    params: {},
    query: {}
  });

  assert.equal(result.success, false);
});
