import test from "node:test";
import assert from "node:assert/strict";
import { AppError } from "../../src/core/exceptions/app-error";
import { MaterialAdjustmentService } from "../../src/modules/material-adjustment/service/material-adjustment.service";
import { prisma } from "../../src/core/prisma/client";

function mockService() {
  const service = new MaterialAdjustmentService() as any;
  service.purchaseRepo = {
    findMaterial: async () => ({ id: "m1", unitId: "u1" }),
    listUserPlants: async () => [{ plantId: "p1" }]
  };
  service.repo = {
    createWithStockAndLedger: async () => ({ adjustment: { id: "a1" }, reused: false })
  };
  service.auditRepository = { createLog: async () => undefined };
  return service as MaterialAdjustmentService;
}

test("unit: material adjustment enforces plant access", async () => {
  const origUserFindFirst = prisma.user.findFirst;
  const origUserPlantFindMany = prisma.userPlant.findMany;

  prisma.user.findFirst = (async () => ({ role: { name: "Staff" } })) as any;
  prisma.userPlant.findMany = (async () => [{ plantId: "p-allowed" }]) as any;

  try {
    const service = mockService() as any;

    await assert.rejects(
      service.create({
        tenantId: "t1",
        userId: "u1",
        plantId: "p-denied",
        materialId: "m1",
        adjustmentType: "INCREMENT",
        quantity: 1,
        reason: "correction"
      }),
      (error: unknown) => error instanceof AppError && error.code === "PLANT_ACCESS_FORBIDDEN"
    );
  } finally {
    prisma.user.findFirst = origUserFindFirst;
    prisma.userPlant.findMany = origUserPlantFindMany;
  }
});

test("unit: material adjustment maps negative-stock conflict to domain error", async () => {
  const origUserFindFirst = prisma.user.findFirst;
  const origUserPlantFindMany = prisma.userPlant.findMany;

  prisma.user.findFirst = (async () => ({ role: { name: "Staff" } })) as any;
  prisma.userPlant.findMany = (async () => [{ plantId: "p1" }]) as any;

  try {
    const service = mockService() as any;
    service.repo.createWithStockAndLedger = async () => {
      throw new Error("NEGATIVE_STOCK");
    };

    await assert.rejects(
      service.create({
        tenantId: "t1",
        userId: "u1",
        plantId: "p1",
        materialId: "m1",
        adjustmentType: "DECREMENT",
        quantity: 5,
        reason: "damage"
      }),
      (error: unknown) => error instanceof AppError && error.code === "MATERIAL_STOCK_NEGATIVE"
    );
  } finally {
    prisma.user.findFirst = origUserFindFirst;
    prisma.userPlant.findMany = origUserPlantFindMany;
  }
});
