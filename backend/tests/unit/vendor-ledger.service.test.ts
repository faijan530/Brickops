import test from "node:test";
import assert from "node:assert/strict";
import { VendorLedgerService } from "../../src/modules/vendor-ledger/service/vendor-ledger.service";
import { AppError } from "../../src/core/exceptions/app-error";

test("unit: vendor ledger service rejects non-positive adjustment amount", async () => {
  const service = new VendorLedgerService();

  await assert.rejects(
    service.createAdjustment({
      tenantId: "t1",
      userId: "u1",
      vendorId: "v1",
      direction: "DEBIT",
      amount: 0,
      adjustmentDate: new Date().toISOString()
    }),
    (error: unknown) => {
      assert.ok(error instanceof AppError);
      assert.equal((error as AppError).code, "VENDOR_ADJUSTMENT_AMOUNT_INVALID");
      return true;
    }
  );
});

test("unit: vendor ledger service rejects adjustment when vendor missing", async () => {
  const service = new VendorLedgerService() as unknown as {
    vendorRepo: { findById: () => Promise<null> };
    createAdjustment: VendorLedgerService["createAdjustment"];
  };
  (service as any).vendorRepo = { findById: async () => null };

  await assert.rejects(
    service.createAdjustment({
      tenantId: "t1",
      userId: "u1",
      vendorId: "v1",
      direction: "CREDIT",
      amount: 100,
      adjustmentDate: new Date().toISOString()
    }),
    (error: unknown) => {
      assert.ok(error instanceof AppError);
      assert.equal((error as AppError).code, "VENDOR_NOT_FOUND");
      return true;
    }
  );
});
