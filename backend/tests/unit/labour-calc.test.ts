import test from "node:test";
import assert from "node:assert/strict";
import { LabourService } from "../../src/modules/labour/service/labour.service";
import { createLabourSchema, createWorkEntrySchema, createLabourPaymentSchema } from "../../src/modules/labour/validator/labour.validator";

test("unit: labour work amount calculations", () => {
  const full = LabourService.calculateWorkAmount("FULL_DAY", 800);
  assert.equal(full, 800);

  const half = LabourService.calculateWorkAmount("HALF_DAY", 800);
  assert.equal(half, 400);

  const quarter = LabourService.calculateWorkAmount("QUARTER_DAY", 800);
  assert.equal(quarter, 200);

  const custom = LabourService.calculateWorkAmount("CUSTOM", 750);
  assert.equal(custom, 750);
});

test("unit: labour master validator checks required fields", () => {
  const valid = createLabourSchema.safeParse({
    body: {
      plantId: "123e4567-e89b-12d3-a456-426614174000",
      name: "Ramesh Kumar",
      openingBalance: 2000,
      defaultDailyRate: 800
    }
  });
  assert.equal(valid.success, true);

  const invalid = createLabourSchema.safeParse({
    body: {
      plantId: "123e4567-e89b-12d3-a456-426614174000",
      name: "",
      openingBalance: -50
    }
  });
  assert.equal(invalid.success, false);
});

test("unit: work entry validator enforces positive amounts", () => {
  const valid = createWorkEntrySchema.safeParse({
    body: {
      plantId: "123e4567-e89b-12d3-a456-426614174000",
      labourId: "123e4567-e89b-12d3-a456-426614174001",
      categoryId: "123e4567-e89b-12d3-a456-426614174002",
      workDate: "2026-08-13",
      workType: "FULL_DAY",
      rate: 800,
      calculatedAmount: 800,
      finalAmount: 850
    }
  });
  assert.equal(valid.success, true);

  const invalid = createWorkEntrySchema.safeParse({
    body: {
      plantId: "123e4567-e89b-12d3-a456-426614174000",
      labourId: "123e4567-e89b-12d3-a456-426614174001",
      categoryId: "123e4567-e89b-12d3-a456-426614174002",
      workDate: "2026-08-13",
      workType: "FULL_DAY",
      rate: -100,
      calculatedAmount: 800,
      finalAmount: 800
    }
  });
  assert.equal(invalid.success, false);
});

test("unit: payment validator requires amount > 0", () => {
  const valid = createLabourPaymentSchema.safeParse({
    body: {
      plantId: "123e4567-e89b-12d3-a456-426614174000",
      labourId: "123e4567-e89b-12d3-a456-426614174001",
      paymentDate: "2026-08-13",
      amount: 1500,
      paymentMethod: "CASH"
    }
  });
  assert.equal(valid.success, true);

  const zeroAmount = createLabourPaymentSchema.safeParse({
    body: {
      plantId: "123e4567-e89b-12d3-a456-426614174000",
      labourId: "123e4567-e89b-12d3-a456-426614174001",
      paymentDate: "2026-08-13",
      amount: 0,
      paymentMethod: "CASH"
    }
  });
  assert.equal(zeroAmount.success, false);
});
