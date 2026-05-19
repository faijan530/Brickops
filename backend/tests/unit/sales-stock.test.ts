import test from "node:test";
import assert from "node:assert/strict";
import { Prisma } from "@prisma/client";
import { aggregateSaleItemQuantities, hasProjectedNegativeStock } from "../../src/modules/sales/service/sales-stock";

test("unit: aggregateSaleItemQuantities deterministically aggregates repeated brick items", () => {
  const aggregated = aggregateSaleItemQuantities([
    { brickSizeId: "b1", quantity: 10 },
    { brickSizeId: "b2", quantity: 5 },
    { brickSizeId: "b1", quantity: new Prisma.Decimal(7) }
  ]);
  assert.equal(aggregated.size, 2);
  assert.equal(aggregated.get("b1")?.toString(), "17");
  assert.equal(aggregated.get("b2")?.toString(), "5");
});

test("unit: hasProjectedNegativeStock guards non-negative invariant", () => {
  assert.equal(hasProjectedNegativeStock(100, 100), false);
  assert.equal(hasProjectedNegativeStock(100, 99), false);
  assert.equal(hasProjectedNegativeStock(100, 101), true);
});
