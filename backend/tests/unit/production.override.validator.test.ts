import test from "node:test";
import assert from "node:assert/strict";
import { createProductionSchema } from "../../src/modules/production/validator/production.validator";

test("unit: production override reason must be at least 3 chars when provided", () => {
  const payload = {
    body: {
      plantId: "11111111-1111-1111-1111-111111111111",
      brickSizeId: "22222222-2222-2222-2222-222222222222",
      productionDate: new Date().toISOString(),
      quantityProduced: 100,
      idempotencyKey: "k1",
      materialConsumptions: [
        {
          materialId: "33333333-3333-3333-3333-333333333333",
          unitId: "44444444-4444-4444-4444-444444444444",
          quantityConsumed: 10,
          calculatedQuantity: 8,
          isOverridden: true,
          overrideReason: "ok"
        }
      ]
    },
    params: {},
    query: {}
  };

  const result = createProductionSchema.safeParse(payload);
  assert.equal(result.success, false);
});

