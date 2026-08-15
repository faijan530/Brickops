import test from "node:test";
import assert from "node:assert/strict";
import { MaterialPurchaseService } from "../../src/modules/material-purchase/service/material-purchase.service";
import { AppError } from "../../src/core/exceptions/app-error";

const baseInput = {
  tenantId: "t1",
  userId: "u1",
  plantId: "p1",
  vendorId: "v1",
  materialId: "m1",
  quantity: 10,
  rate: 100,
  transportCost: 50,
  purchaseDate: new Date().toISOString(),
  idempotencyKey: "idem-unit-0001"
} as const;

function mockService() {
  const service = new MaterialPurchaseService() as any;
  service.repo = {
    findVendor: async () => ({ id: "v1" }),
    findMaterial: async () => ({ id: "m1", unitId: "u1" }),
    findPlant: async () => ({ id: "p1" }),
    listUserPlants: async () => [],
    findVendorAccountSummary: async () => ({ availableAdvance: 0 }),
    createWithFinancials: async () => ({ purchase: { id: "mp1" }, reused: false })
  };
  return service as MaterialPurchaseService;
}

test("unit: material purchase PAID requires paidAmount equal to total", async () => {
  const service = mockService();
  await assert.rejects(
    service.create({ ...baseInput, paymentStatus: "PAID", paidAmount: 1000, paymentMethod: "CASH", cashierId: "c1" }),
    (error: unknown) => error instanceof AppError && error.code === "MATERIAL_PURCHASE_PAYMENT_STATUS_INVALID"
  );
});

test("unit: material purchase PARTIAL requires 0 < paidAmount < total", async () => {
  const service = mockService();
  await assert.rejects(
    service.create({ ...baseInput, paymentStatus: "PARTIAL", paidAmount: 0, paymentMethod: "UPI" }),
    (error: unknown) => error instanceof AppError && error.code === "MATERIAL_PURCHASE_PAYMENT_STATUS_INVALID"
  );
});

test("unit: material purchase DUE requires paidAmount 0 and no payment method", async () => {
  const service = mockService();
  await assert.rejects(
    service.create({ ...baseInput, paymentStatus: "DUE", paidAmount: 1 }),
    (error: unknown) =>
      error instanceof AppError &&
      (error.code === "MATERIAL_PURCHASE_PAYMENT_STATUS_INVALID" || error.code === "MATERIAL_PURCHASE_PAYMENT_METHOD_REQUIRED")
  );

  await assert.rejects(
    service.create({ ...baseInput, paymentStatus: "DUE", paidAmount: 0, paymentMethod: "CASH", cashierId: "c1" }),
    (error: unknown) => error instanceof AppError && (error.code === "MATERIAL_PURCHASE_PAYMENT_STATUS_INVALID" || error.code === "CASHIER_PAYMENT_METHOD_REQUIRED")
  );
});

test("unit: material purchase computes totals and allows valid PAID", async () => {
  const service = mockService();
  const result = await service.create({ ...baseInput, paymentStatus: "PAID", paidAmount: 1050, paymentMethod: "CASH", cashierId: "c1" });
  assert.equal((result as any).purchase.id, "mp1");
});

test("unit: material purchase allows PAID with zero cash when fully covered by advance", async () => {
  const service = mockService();
  service.repo.findVendorAccountSummary = async () => ({ availableAdvance: 1050 });
  const result = await service.create({
    ...baseInput,
    paymentStatus: "PAID",
    paidAmount: 0,
    useAdvance: true,
    advanceApplyAmount: 1050
  });
  assert.equal((result as any).purchase.id, "mp1");
});

test("unit: material purchase rejects payment metadata when no cash is paid", async () => {
  const service = mockService();
  await assert.rejects(
    service.create({
      ...baseInput,
      paymentStatus: "PAID",
      paidAmount: 0,
      useAdvance: true,
      advanceApplyAmount: 1050,
      paymentMethod: "CASH",
      cashierId: "c1"
    }),
    (error: unknown) => error instanceof AppError && error.code === "MATERIAL_PURCHASE_PAYMENT_STATUS_INVALID"
  );
});

test("unit: material purchase requires idempotency key", async () => {
  const service = mockService();
  await assert.rejects(
    service.create({ ...baseInput, idempotencyKey: "", paymentStatus: "DUE", paidAmount: 0 }),
    (error: unknown) => error instanceof AppError && error.code === "MATERIAL_PURCHASE_IDEMPOTENCY_REQUIRED"
  );
});
