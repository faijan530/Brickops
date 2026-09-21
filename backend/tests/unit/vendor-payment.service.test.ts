import test from "node:test";
import assert from "node:assert/strict";
import { VendorPaymentService } from "../../src/modules/vendor-payment/service/vendor-payment.service";
import { AppError } from "../../src/core/exceptions/app-error";
import { prisma } from "../../src/core/prisma/client";

test("unit: vendor payment service rejects non-positive amount", async () => {
  const service = new VendorPaymentService();

  await assert.rejects(
    service.create({
      tenantId: "t1",
      userId: "u1",
      vendorId: "v1",
      amount: 0,
      paymentMethod: "CASH",
      paymentDate: new Date().toISOString()
    }),
    (error: unknown) => {
      assert.ok(error instanceof AppError);
      assert.equal((error as AppError).code, "VENDOR_PAYMENT_AMOUNT_INVALID");
      return true;
    }
  );
});

test("unit: vendor payment service rejects when vendor missing", async () => {
  const origUserFindFirst = prisma.user.findFirst;
  const origUserPlantFindMany = prisma.userPlant.findMany;

  prisma.user.findFirst = (async () => ({ role: { name: "Owner" } })) as any;
  prisma.userPlant.findMany = (async () => [{ plantId: "p1" }]) as any;

  try {
    const service = new VendorPaymentService() as unknown as {
      repo: { findVendor: () => Promise<null> };
      create: VendorPaymentService["create"];
    };

    (service as any).repo = { findVendor: async () => null };

    await assert.rejects(
      service.create({
        tenantId: "t1",
        userId: "u1",
        vendorId: "v1",
        amount: 100,
        paymentMethod: "CASH",
        paymentDate: new Date().toISOString()
      }),
      (error: unknown) => {
        assert.ok(error instanceof AppError);
        assert.equal((error as AppError).code, "VENDOR_NOT_FOUND");
        return true;
      }
    );
  } finally {
    prisma.user.findFirst = origUserFindFirst;
    prisma.userPlant.findMany = origUserPlantFindMany;
  }
});
