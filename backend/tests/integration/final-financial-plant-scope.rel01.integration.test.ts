import assert from "node:assert/strict";
import crypto from "node:crypto";
import test from "node:test";
import { prisma } from "../../src/core/prisma/client";
import { signAccessToken } from "../../src/modules/auth/utils/jwt";
import { registerTenant } from "../helpers/vendor-test.utils";

async function createManagerToken(
  owner: Awaited<ReturnType<typeof registerTenant>>,
  plantIds: string[]
) {
  const role = await prisma.role.findFirstOrThrow({
    where: { tenantId: owner.tenantId, name: "Manager" }
  });
  const user = await prisma.user.create({
    data: {
      tenantId: owner.tenantId,
      fullName: `REL01 Manager ${Date.now()}-${Math.random()}`,
      mobile: `9${Math.floor(100000000 + Math.random() * 900000000)}`,
      email: `rel01-${Date.now()}-${Math.random()}@example.com`,
      passwordHash: "test-only-hash",
      roleId: role.id,
      status: "ACTIVE"
    }
  });
  for (const plantId of plantIds) {
    await prisma.userPlant.create({
      data: {
        tenantId: owner.tenantId,
        userId: user.id,
        plantId,
        isActive: true
      }
    });
  }
  const session = await prisma.session.create({
    data: {
      tenantId: owner.tenantId,
      userId: user.id,
      status: "ACTIVE",
      refreshTokenId: crypto.randomUUID(),
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000)
    }
  });
  return {
    user,
    token: signAccessToken({
      sub: user.id,
      tenantId: owner.tenantId,
      roleId: role.id,
      roleName: "Manager",
      sessionId: session.id
    })
  };
}

async function snapshot(input: {
  tenantId: string;
  plantId: string;
  brickSizeId: string;
  materialId: string;
  cashierId: string;
  customerId: string;
  vendorId: string;
}) {
  const [
    finished,
    material,
    damagedCount,
    adjustmentCount,
    cashierLedgerCount,
    customerPaymentCount,
    vendorPaymentCount,
    saleCount,
    customerSummary,
    vendorSummary
  ] = await Promise.all([
    prisma.finishedGoodsStock.findUniqueOrThrow({
      where: {
        tenantId_plantId_brickSizeId: {
          tenantId: input.tenantId,
          plantId: input.plantId,
          brickSizeId: input.brickSizeId
        }
      }
    }),
    prisma.materialStock.findUniqueOrThrow({
      where: {
        tenantId_plantId_materialId: {
          tenantId: input.tenantId,
          plantId: input.plantId,
          materialId: input.materialId
        }
      }
    }),
    prisma.damagedBrick.count({ where: { tenantId: input.tenantId, plantId: input.plantId } }),
    prisma.materialAdjustment.count({ where: { tenantId: input.tenantId, plantId: input.plantId } }),
    prisma.cashierLedger.count({ where: { tenantId: input.tenantId, cashierId: input.cashierId } }),
    prisma.customerPayment.count({ where: { tenantId: input.tenantId, customerId: input.customerId } }),
    prisma.vendorPayment.count({ where: { tenantId: input.tenantId, vendorId: input.vendorId } }),
    prisma.sale.count({ where: { tenantId: input.tenantId, customerId: input.customerId } }),
    prisma.customerAccountSummary.findFirst({
      where: { tenantId: input.tenantId, customerId: input.customerId }
    }),
    prisma.vendorAccountSummary.findFirst({
      where: { tenantId: input.tenantId, vendorId: input.vendorId }
    })
  ]);

  return {
    finishedAvailable: String(finished.availableQuantity),
    finishedDamaged: String(finished.damagedQuantity),
    materialQuantity: String(material.currentQuantity),
    damagedCount,
    adjustmentCount,
    cashierLedgerCount,
    customerPaymentCount,
    vendorPaymentCount,
    saleCount,
    customerOutstanding: String(customerSummary?.currentOutstanding ?? 0),
    customerAdvance: String(customerSummary?.availableAdvance ?? 0),
    vendorOutstanding: String(vendorSummary?.currentOutstanding ?? 0),
    vendorAdvance: String(vendorSummary?.availableAdvance ?? 0)
  };
}

async function assertDeniedPlantMutations(input: {
  owner: Awaited<ReturnType<typeof registerTenant>>;
  token: string;
  plantId: string;
  brickSizeId: string;
  materialId: string;
  cashierId: string;
  customerId: string;
  vendorId: string;
  label: string;
}) {
  const { owner, token, plantId, brickSizeId, materialId, cashierId, customerId, vendorId, label } = input;

  const cashierList = await owner.request
    .get("/api/v1/cashiers")
    .set("Authorization", `Bearer ${token}`);
  assert.equal(cashierList.status, 200, JSON.stringify(cashierList.body));
  assert.ok(
    !cashierList.body.data.some((row: any) => row.id === cashierId),
    `${label}: inaccessible Plant cashier must not appear in unfiltered list`
  );

  const summary = await owner.request
    .get(`/api/v1/cashiers/${cashierId}/summary`)
    .set("Authorization", `Bearer ${token}`);
  assert.equal(summary.status, 403, JSON.stringify(summary.body));
  assert.equal(summary.body.error.code, "PLANT_ACCESS_FORBIDDEN");

  const funding = await owner.request
    .post(`/api/v1/cashiers/${cashierId}/funds`)
    .set("Authorization", `Bearer ${token}`)
    .send({
      sourceType: "OWNER_CONTRIBUTION",
      sourceName: `REL01 ${label}`,
      amount: 100,
      transactionDate: new Date().toISOString(),
      referenceNumber: `REL01-${label}`,
      idempotencyKey: crypto.randomUUID()
    });
  assert.equal(funding.status, 403, JSON.stringify(funding.body));
  assert.equal(funding.body.error.code, "PLANT_ACCESS_FORBIDDEN");

  const damage = await owner.request
    .post("/api/v1/damaged-bricks")
    .set("Authorization", `Bearer ${token}`)
    .send({
      plantId,
      brickSizeId,
      quantity: 2,
      reason: "PRODUCTION_DEFECT",
      idempotencyKey: `rel01-damage-${label}-${Date.now()}`
    });
  assert.equal(damage.status, 403, JSON.stringify(damage.body));
  assert.equal(damage.body.error.code, "PLANT_ACCESS_FORBIDDEN");

  const adjustment = await owner.request
    .post("/api/v1/material-adjustments")
    .set("Authorization", `Bearer ${token}`)
    .send({
      plantId,
      materialId,
      adjustmentType: "DECREMENT",
      quantity: 2,
      reason: "REL01 security check",
      idempotencyKey: `rel01-adjust-${label}-${Date.now()}`
    });
  assert.equal(adjustment.status, 403, JSON.stringify(adjustment.body));
  assert.equal(adjustment.body.error.code, "PLANT_ACCESS_FORBIDDEN");

  const customerPayment = await owner.request
    .post("/api/v1/customer-payments")
    .set("Authorization", `Bearer ${token}`)
    .send({
      customerId,
      amount: 50,
      paymentMethod: "CASH",
      paymentDate: new Date().toISOString(),
      cashierId,
      purpose: "AUTO",
      idempotencyKey: `rel01-customer-${label}-${Date.now()}`
    });
  assert.equal(customerPayment.status, 403, JSON.stringify(customerPayment.body));
  assert.equal(customerPayment.body.error.code, "PLANT_ACCESS_FORBIDDEN");

  const sale = await owner.request
    .post("/api/v1/sales")
    .set("Authorization", `Bearer ${token}`)
    .send({
      plantId,
      customerId,
      salesDate: new Date().toISOString(),
      invoiceType: "NON_GST",
      receivedAmount: 0,
      transportCharge: 0,
      idempotencyKey: `rel01-sale-${label}-${Date.now()}`,
      items: [{ brickSizeId, quantity: 1, rate: 5 }]
    });
  assert.equal(sale.status, 403, JSON.stringify(sale.body));
  assert.equal(sale.body.error.code, "PLANT_ACCESS_FORBIDDEN");

  const vendorPayment = await owner.request
    .post("/api/v1/vendor-payments")
    .set("Authorization", `Bearer ${token}`)
    .send({
      vendorId,
      amount: 50,
      paymentMethod: "CASH",
      paymentDate: new Date().toISOString(),
      plantId,
      purpose: "AUTO",
      idempotencyKey: `rel01-vendor-${label}-${Date.now()}`
    });
  assert.equal(vendorPayment.status, 403, JSON.stringify(vendorPayment.body));
  assert.equal(vendorPayment.body.error.code, "PLANT_ACCESS_FORBIDDEN");
}

test("integration: REL01 zero-membership and wrong-Plant Managers cannot mutate Plant-scoped finance or stock", async () => {
  const owner = await registerTenant();

  const plantA = await prisma.plant.create({
    data: {
      tenantId: owner.tenantId,
      name: `REL01 Plant A ${Date.now()}`,
      address: "A",
      state: "Maharashtra",
      district: "Pune",
      status: "ACTIVE"
    }
  });
  const plantB = await prisma.plant.create({
    data: {
      tenantId: owner.tenantId,
      name: `REL01 Plant B ${Date.now()}`,
      address: "B",
      state: "Maharashtra",
      district: "Pune",
      status: "ACTIVE"
    }
  });

  const brick = await prisma.brickSize.create({
    data: {
      tenantId: owner.tenantId,
      name: `REL01 Brick ${Date.now()}`,
      sizeLabel: "8 Inch",
      status: "ACTIVE"
    }
  });
  await prisma.finishedGoodsStock.create({
    data: {
      tenantId: owner.tenantId,
      plantId: plantA.id,
      brickSizeId: brick.id,
      availableQuantity: 100,
      damagedQuantity: 0
    }
  });

  const unit = await prisma.unit.create({
    data: {
      tenantId: owner.tenantId,
      name: `REL01 Kilogram ${Date.now()}`,
      code: `KG-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      status: "ACTIVE"
    }
  });
  const material = await prisma.materialType.create({
    data: {
      tenantId: owner.tenantId,
      name: `REL01 Fly Ash ${Date.now()}`,
      unitId: unit.id,
      status: "ACTIVE"
    }
  });
  await prisma.materialStock.create({
    data: {
      tenantId: owner.tenantId,
      plantId: plantA.id,
      materialId: material.id,
      unitId: unit.id,
      currentQuantity: 100
    }
  });

  const vendor = await prisma.vendor.create({
    data: {
      tenantId: owner.tenantId,
      name: `REL01 Vendor ${Date.now()}`,
      status: "ACTIVE"
    }
  });
  const customer = await prisma.customer.create({
    data: {
      tenantId: owner.tenantId,
      name: `REL01 Customer ${Date.now()}`,
      status: "ACTIVE"
    }
  });

  const cashierResponse = await owner.request
    .post("/api/v1/cashiers")
    .set("Authorization", `Bearer ${owner.token}`)
    .send({
      userId: owner.userId,
      plantId: plantA.id,
      openingBalance: 500,
      isActive: true
    });
  assert.equal(cashierResponse.status, 201, JSON.stringify(cashierResponse.body));
  const cashierId = cashierResponse.body.data.id as string;

  const zeroPlantManager = await createManagerToken(owner, []);
  const plantBManager = await createManagerToken(owner, [plantB.id]);

  const stateInput = {
    tenantId: owner.tenantId,
    plantId: plantA.id,
    brickSizeId: brick.id,
    materialId: material.id,
    cashierId,
    customerId: customer.id,
    vendorId: vendor.id
  };
  const before = await snapshot(stateInput);

  await assertDeniedPlantMutations({
    owner,
    token: zeroPlantManager.token,
    plantId: plantA.id,
    brickSizeId: brick.id,
    materialId: material.id,
    cashierId,
    customerId: customer.id,
    vendorId: vendor.id,
    label: "zero-membership"
  });

  // Explicit tenant-wide payment endpoints also fail closed when a non-Owner
  // has no active Plant responsibility at all.
  const zeroCustomerUnscoped = await owner.request
    .post("/api/v1/customer-payments")
    .set("Authorization", `Bearer ${zeroPlantManager.token}`)
    .send({
      customerId: customer.id,
      amount: 25,
      paymentMethod: "UPI",
      paymentDate: new Date().toISOString(),
      purpose: "ADVANCE",
      idempotencyKey: `rel01-zero-customer-unscoped-${Date.now()}`
    });
  assert.equal(zeroCustomerUnscoped.status, 403, JSON.stringify(zeroCustomerUnscoped.body));
  assert.equal(zeroCustomerUnscoped.body.error.code, "PLANT_ACCESS_FORBIDDEN");

  const zeroVendorUnscoped = await owner.request
    .post("/api/v1/vendor-payments")
    .set("Authorization", `Bearer ${zeroPlantManager.token}`)
    .send({
      vendorId: vendor.id,
      amount: 25,
      paymentMethod: "UPI",
      paymentDate: new Date().toISOString(),
      purpose: "ADVANCE",
      idempotencyKey: `rel01-zero-vendor-unscoped-${Date.now()}`
    });
  assert.equal(zeroVendorUnscoped.status, 403, JSON.stringify(zeroVendorUnscoped.body));
  assert.equal(zeroVendorUnscoped.body.error.code, "PLANT_ACCESS_FORBIDDEN");

  await assertDeniedPlantMutations({
    owner,
    token: plantBManager.token,
    plantId: plantA.id,
    brickSizeId: brick.id,
    materialId: material.id,
    cashierId,
    customerId: customer.id,
    vendorId: vendor.id,
    label: "wrong-plant"
  });

  const after = await snapshot(stateInput);
  assert.deepEqual(after, before, "all denied REL01 security attempts must be non-mutating");

  // Owner remains explicit all-Plant authority even without UserPlant rows for Plant A.
  const ownerCashierSummary = await owner.request
    .get(`/api/v1/cashiers/${cashierId}/summary`)
    .set("Authorization", `Bearer ${owner.token}`);
  assert.equal(ownerCashierSummary.status, 200, JSON.stringify(ownerCashierSummary.body));
});
