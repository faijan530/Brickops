import test from "node:test";
import assert from "node:assert/strict";
import { computeOutstandingFromTotals, isOutstandingConsistent } from "../../src/modules/customer-summary/service/reconciliation";

test("unit: reconciliation computes deterministic outstanding", () => {
  assert.equal(computeOutstandingFromTotals({ totalSales: 1000, totalReceived: 250 }), 750);
  assert.equal(computeOutstandingFromTotals({ totalSales: 1000, totalReceived: 1000 }), 0);
});

test("unit: reconciliation consistency validator flags mismatches", () => {
  assert.equal(isOutstandingConsistent({ totalSales: 1200, totalReceived: 450, currentOutstanding: 750 }), true);
  assert.equal(isOutstandingConsistent({ totalSales: 1200, totalReceived: 450, currentOutstanding: 700 }), false);
});
