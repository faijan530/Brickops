import test, { before } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { registerTenant } from "../helpers/vendor-test.utils";
import { MaterialPurchaseService } from "../../src/modules/material-purchase/service/material-purchase.service";
import { AppError } from "../../src/core/exceptions/app-error";

let tenantId = randomUUID();
let userId = randomUUID();
const plantId = randomUUID();
const vendorId = randomUUID();
const materialId = randomUUID();
const unitId = randomUUID();
const cashierId = randomUUID();
const purchaseId = randomUUID();

let baseInput = {
  tenantId,
  userId,
  plantId,
  vendorId,
  materialId,
  quantity: 10,
  rate: 100,
  transportCost: 50,
  purchaseDate: new Date().toISOString(),
  idempotencyKey: "idem-unit-0001"
};

function mockService() {
  const service = new MaterialPurchaseService() as any;
  service.repo = {
    findVendor: async () => ({ id: vendorId }),
    findMaterial: async () => ({ id: materialId, unitId }),
    findPlant: async () => ({ id: plantId }),
    listUserPlants: async () => [{ plantId }],
    findVendorAccountSummary: async () => ({ availableAdvance: 0 }),
    createWithFinancials: async () => ({ purchase: { id: purchaseId }, reused: false })
  };
  return service as MaterialPurchaseService;
}

before(async () => {
  const tenantCtx = await registerTenant();
  tenantId = tenantCtx.tenantId;
  userId = tenantCtx.userId;

  baseInput = {
    tenantId,
    userId,
    plantId,
    vendorId,
    materialId,
    quantity: 10,
    rate: 100,
    transportCost: 50,
    purchaseDate: new Date().toISOString(),
    idempotencyKey: "idem-unit-0001"
  };
});

test("unit: material purchase PAID requires paidAmount equal to total", async () => {
  const service = mockService();
  await assert.rejects(
    service.create({ ...baseInput, paymentStatus: "PAID", paidAmount: 1000, paymentMethod: "CASH", cashierId }),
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
    service.create({ ...baseInput, paymentStatus: "DUE", paidAmount: 0, paymentMethod: "CASH", cashierId }),
    (error: unknown) => error instanceof AppError && (error.code === "MATERIAL_PURCHASE_PAYMENT_STATUS_INVALID" || error.code === "CASHIER_PAYMENT_METHOD_REQUIRED")
  );
});

test("unit: material purchase computes totals and allows valid PAID", async () => {
  const service = mockService();
  const result = await service.create({ ...baseInput, paymentStatus: "PAID", paidAmount: 1050, paymentMethod: "CASH", cashierId });
  assert.equal((result as any).purchase.id, purchaseId);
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
  assert.equal((result as any).purchase.id, purchaseId);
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
      cashierId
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
