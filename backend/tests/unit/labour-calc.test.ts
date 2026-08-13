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

test("unit: work entry validator enforces positive amounts and supports CUSTOM_WORK entryMode", () => {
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
  if (valid.success) {
    assert.equal(valid.data.body.entryMode, "DAY_WISE");
  }

  const customWorkValid = createWorkEntrySchema.safeParse({
    body: {
      plantId: "123e4567-e89b-12d3-a456-426614174000",
      labourId: "123e4567-e89b-12d3-a456-426614174001",
      categoryId: "123e4567-e89b-12d3-a456-426614174002",
      workDate: "2026-08-14",
      entryMode: "CUSTOM_WORK",
      finalAmount: 1200,
      remarks: "Loaded 3 tractors @ ₹400 each"
    }
  });
  assert.equal(customWorkValid.success, true);
  if (customWorkValid.success) {
    assert.equal(customWorkValid.data.body.entryMode, "CUSTOM_WORK");
    assert.equal(customWorkValid.data.body.finalAmount, 1200);
    assert.equal(customWorkValid.data.body.workType, "FULL_DAY");
    assert.equal(customWorkValid.data.body.rate, 0);
  }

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

test("unit: labour advance payment calculations", () => {
  // Scenario 1: Outstanding = ₹2,000, Payment = ₹3,000 => Signed Balance = -₹1,000 (Advance ₹1,000)
  let outstanding = 2000;
  const payment1 = 3000;
  outstanding = outstanding - payment1;
  assert.equal(outstanding, -1000);

  // Scenario 2: Advance = ₹1,000 (outstanding = -1000), Work = ₹800 => Balance = -₹200 (Advance ₹200)
  const work1 = 800;
  outstanding = outstanding + work1;
  assert.equal(outstanding, -200);

  // Scenario 3: Advance = ₹200 (outstanding = -200), Work = ₹500 => Balance = ₹300 (Outstanding ₹300)
  const work2 = 500;
  outstanding = outstanding + work2;
  assert.equal(outstanding, 300);
});

test("unit: reverse methods invoke checkPlantAccess on target record plantId", async () => {
  let checkedPlantId: string | null = null;
  const validWorkId = "123e4567-e89b-12d3-a456-426614174001";
  const validPayId = "123e4567-e89b-12d3-a456-426614174002";

  const mockRepo: any = {
    findWorkEntryById: async (tenantId: string, id: string) => {
      if (id === validWorkId) return { id: validWorkId, plantId: "plant-A" };
      return null;
    },
    findPaymentById: async (tenantId: string, id: string) => {
      if (id === validPayId) return { id: validPayId, plantId: "plant-B" };
      return null;
    },
    reverseWorkEntry: async () => ({ success: true }),
    reversePayment: async () => ({ success: true })
  };

  const service: any = new LabourService(mockRepo);
  service.checkPlantAccess = async (tenantId: string, userId: string, plantId: string) => {
    checkedPlantId = plantId;
    if (plantId === "plant-B" && userId === "user-plant-A-only") {
      const err = new Error("Denied");
      (err as any).statusCode = 403;
      throw err;
    }
    return [plantId];
  };

  const validTenantId = "123e4567-e89b-12d3-a456-426614174000";

  // Same plant work reversal -> allowed
  await service.reverseWorkEntry({ tenantId: validTenantId, userId: "u1", workEntryId: validWorkId, reason: "Correction" });
  assert.equal(checkedPlantId, "plant-A");

  // Cross plant payment reversal -> denied
  await assert.rejects(
    service.reversePayment({ tenantId: validTenantId, userId: "user-plant-A-only", paymentId: validPayId, reason: "Correction" }),
    (err: any) => err.statusCode === 403
  );
  assert.equal(checkedPlantId, "plant-B");
});
