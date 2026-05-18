import test from "node:test";
import assert from "node:assert/strict";
import { roundCalculatedConsumption, roundCostMoney, roundCostPerBrick } from "../../src/shared/utils/decimal-policy";

test("unit: deterministic rounding uses 3-decimal half-up policy", () => {
  assert.equal(roundCalculatedConsumption("1.2344").toString(), "1.234");
  assert.equal(roundCalculatedConsumption("1.2345").toString(), "1.235");
  assert.equal(roundCalculatedConsumption("20").toString(), "20");
});

test("unit: deterministic cost rounding policy is fixed for money and per-brick values", () => {
  assert.equal(roundCostMoney("10.234").toString(), "10.23");
  assert.equal(roundCostMoney("10.235").toString(), "10.24");
  assert.equal(roundCostPerBrick("0.12344").toString(), "0.1234");
  assert.equal(roundCostPerBrick("0.12345").toString(), "0.1235");
});
