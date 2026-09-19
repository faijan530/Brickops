import assert from "node:assert/strict";
import test from "node:test";
import { prisma } from "../../src/core/prisma/client";
import { hashPassword } from "../../src/modules/auth/utils/password";
import { randomMobile, registerTenant } from "../helpers/vendor-test.utils";

async function createPlant(tenantId: string, suffix: string) {
  return prisma.plant.create({
    data: {
      tenantId,
      name: `W-R01 Plant ${suffix} ${Date.now()}-${Math.random()}`,
      address: "Industrial Area",
      state: "Maharashtra",
      district: "Pune",
      status: "ACTIVE"
    }
  });
}

async function createManager(
  owner: Awaited<ReturnType<typeof registerTenant>>,
  plantIds: string[]
) {
  const role = await prisma.role.findFirstOrThrow({
    where: { tenantId: owner.tenantId, name: "Manager" }
  });
  const mobile = randomMobile();
  const password = "Password@123";
  const user = await prisma.user.create({
    data: {
      tenantId: owner.tenantId,
      fullName: `W-R01 Manager ${Date.now()}-${Math.random()}`,
      mobile,
      passwordHash: await hashPassword(password),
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
  const login = await owner.request
    .post("/api/v1/auth/login")
    .send({ identifier: mobile, password });
  assert.equal(login.status, 200, JSON.stringify(login.body));
  return { user, token: login.body.data.accessToken as string };
}

test("integration: W-R01 invoice and receipt share authorization inherits canonical Plant scope", async () => {
  const owner = await registerTenant();
  const plantA = await createPlant(owner.tenantId, "A");
  const plantB = await createPlant(owner.tenantId, "B");

  const brick = await prisma.brickSize.create({
    data: {
      tenantId: owner.tenantId,
      name: `W-R01 Brick ${Date.now()}`,
      sizeLabel: "8 Inch",
      status: "ACTIVE"
    }
  });
  await prisma.finishedGoodsStock.create({
    data: {
      tenantId: owner.tenantId,
      plantId: plantA.id,
      brickSizeId: brick.id,
      availableQuantity: 1000
    }
  });

  const customerResponse = await owner.request
    .post("/api/v1/customers")
    .set("Authorization", `Bearer ${owner.token}`)
    .send({
      name: `W-R01 Buyer ${Date.now()}`,
      mobile: randomMobile(),
      address: "Pune, Maharashtra"
    });
  assert.equal(customerResponse.status, 201, JSON.stringify(customerResponse.body));
  const customerId = customerResponse.body.data.id as string;

  const sale = await owner.request
    .post("/api/v1/sales")
    .set("Authorization", `Bearer ${owner.token}`)
    .send({
      plantId: plantA.id,
      customerId,
      salesDate: new Date().toISOString(),
      invoiceType: "NON_GST",
      receivedAmount: 0,
      transportCharge: 0,
      idempotencyKey: `wr01-sale-${Date.now()}`,
      items: [{ brickSizeId: brick.id, quantity: 10, rate: 5 }]
    });
  assert.equal(sale.status, 201, JSON.stringify(sale.body));
  const saleId = sale.body.data.id as string;

  const payment = await owner.request
    .post("/api/v1/customer-payments")
    .set("Authorization", `Bearer ${owner.token}`)
    .send({
      customerId,
      amount: 20,
      paymentMethod: "UPI",
      paymentDate: new Date().toISOString(),
      purpose: "AUTO",
      idempotencyKey: `wr01-payment-${Date.now()}`
    });
  assert.equal(payment.status, 201, JSON.stringify(payment.body));
  const paymentId = payment.body.data.id as string;

  // A non-Owner with zero active Plant memberships must never regain legacy
  // tenant-wide invoice visibility.
  const zeroPlantManager = await createManager(owner, []);
  const zeroPlantList = await owner.request
    .get("/api/v1/invoices")
    .set("Authorization", `Bearer ${zeroPlantManager.token}`);
  assert.equal(zeroPlantList.status, 200, JSON.stringify(zeroPlantList.body));
  assert.equal(zeroPlantList.body.data.total, 0);

  const zeroPlantInvoice = await owner.request
    .get(`/api/v1/invoices/${saleId}`)
    .set("Authorization", `Bearer ${zeroPlantManager.token}`);
  assert.equal(zeroPlantInvoice.status, 403, JSON.stringify(zeroPlantInvoice.body));
  assert.equal(zeroPlantInvoice.body.error.code, "PLANT_ACCESS_FORBIDDEN");

  const manager = await createManager(owner, [plantB.id]);

  const deniedAuditBefore = await prisma.auditLog.count({
    where: {
      tenantId: owner.tenantId,
      userId: manager.user.id,
      action: "SHARE_INITIATED"
    }
  });

  const deniedInvoice = await owner.request
    .get(`/api/v1/invoices/${saleId}`)
    .set("Authorization", `Bearer ${manager.token}`);
  assert.equal(deniedInvoice.status, 403, JSON.stringify(deniedInvoice.body));
  assert.equal(deniedInvoice.body.error.code, "PLANT_ACCESS_FORBIDDEN");

  const deniedInvoicePdf = await owner.request
    .get(`/api/v1/invoices/${saleId}/pdf`)
    .set("Authorization", `Bearer ${manager.token}`);
  assert.equal(deniedInvoicePdf.status, 403, JSON.stringify(deniedInvoicePdf.body));
  assert.equal(deniedInvoicePdf.body.error.code, "PLANT_ACCESS_FORBIDDEN");

  const deniedInvoiceShare = await owner.request
    .post("/api/v1/customer-communications/share-started")
    .set("Authorization", `Bearer ${manager.token}`)
    .send({ type: "INVOICE", entityId: saleId });
  assert.equal(deniedInvoiceShare.status, 403, JSON.stringify(deniedInvoiceShare.body));
  assert.equal(deniedInvoiceShare.body.error.code, "PLANT_ACCESS_FORBIDDEN");

  const deniedReceipt = await owner.request
    .get(`/api/v1/customer-payments/${paymentId}/receipt`)
    .set("Authorization", `Bearer ${manager.token}`);
  assert.equal(deniedReceipt.status, 403, JSON.stringify(deniedReceipt.body));
  assert.equal(deniedReceipt.body.error.code, "PLANT_ACCESS_FORBIDDEN");

  const deniedReceiptShare = await owner.request
    .post("/api/v1/customer-communications/share-started")
    .set("Authorization", `Bearer ${manager.token}`)
    .send({ type: "PAYMENT_RECEIPT", entityId: paymentId });
  assert.equal(deniedReceiptShare.status, 403, JSON.stringify(deniedReceiptShare.body));
  assert.equal(deniedReceiptShare.body.error.code, "PLANT_ACCESS_FORBIDDEN");

  const deniedProfile = await owner.request
    .get("/api/v1/invoices/profile")
    .query({ plantId: plantA.id })
    .set("Authorization", `Bearer ${manager.token}`);
  assert.equal(deniedProfile.status, 403, JSON.stringify(deniedProfile.body));
  assert.equal(deniedProfile.body.error.code, "PLANT_ACCESS_FORBIDDEN");

  const deniedList = await owner.request
    .get("/api/v1/invoices")
    .query({ plantId: plantA.id })
    .set("Authorization", `Bearer ${manager.token}`);
  assert.equal(deniedList.status, 403, JSON.stringify(deniedList.body));
  assert.equal(deniedList.body.error.code, "PLANT_ACCESS_FORBIDDEN");

  assert.equal(
    await prisma.auditLog.count({
      where: {
        tenantId: owner.tenantId,
        userId: manager.user.id,
        action: "SHARE_INITIATED"
      }
    }),
    deniedAuditBefore,
    "denied source authorization must not create share audit"
  );

  await prisma.userPlant.create({
    data: {
      tenantId: owner.tenantId,
      userId: manager.user.id,
      plantId: plantA.id,
      isActive: true
    }
  });

  const allowedInvoice = await owner.request
    .get(`/api/v1/invoices/${saleId}`)
    .set("Authorization", `Bearer ${manager.token}`);
  assert.equal(allowedInvoice.status, 200, JSON.stringify(allowedInvoice.body));

  const allowedReceipt = await owner.request
    .get(`/api/v1/customer-payments/${paymentId}/receipt`)
    .set("Authorization", `Bearer ${manager.token}`);
  assert.equal(allowedReceipt.status, 200, JSON.stringify(allowedReceipt.body));

  const allowedInvoiceShare = await owner.request
    .post("/api/v1/customer-communications/share-started")
    .set("Authorization", `Bearer ${manager.token}`)
    .send({ type: "INVOICE", entityId: saleId });
  assert.equal(allowedInvoiceShare.status, 200, JSON.stringify(allowedInvoiceShare.body));
  assert.equal(allowedInvoiceShare.body.data.deliveryStatus, "UNKNOWN_NATIVE_SHARE");

  const allowedReceiptShare = await owner.request
    .post("/api/v1/customer-communications/share-started")
    .set("Authorization", `Bearer ${manager.token}`)
    .send({ type: "PAYMENT_RECEIPT", entityId: paymentId });
  assert.equal(allowedReceiptShare.status, 200, JSON.stringify(allowedReceiptShare.body));
  assert.equal(allowedReceiptShare.body.data.deliveryStatus, "UNKNOWN_NATIVE_SHARE");
});

test("integration: W-R01 unallocated payment receipt fails closed for non-Owner", async () => {
  const owner = await registerTenant();
  const plant = await createPlant(owner.tenantId, "advance");

  const customerResponse = await owner.request
    .post("/api/v1/customers")
    .set("Authorization", `Bearer ${owner.token}`)
    .send({
      name: `W-R01 Advance Buyer ${Date.now()}`,
      mobile: randomMobile(),
      address: "Pune, Maharashtra"
    });
  assert.equal(customerResponse.status, 201, JSON.stringify(customerResponse.body));
  const customerId = customerResponse.body.data.id as string;

  const advance = await owner.request
    .post("/api/v1/customer-payments")
    .set("Authorization", `Bearer ${owner.token}`)
    .send({
      customerId,
      amount: 100,
      paymentMethod: "BANK_TRANSFER",
      paymentDate: new Date().toISOString(),
      purpose: "ADVANCE",
      idempotencyKey: `wr01-advance-${Date.now()}`
    });
  assert.equal(advance.status, 201, JSON.stringify(advance.body));
  const paymentId = advance.body.data.id as string;

  const manager = await createManager(owner, [plant.id]);

  const denied = await owner.request
    .get(`/api/v1/customer-payments/${paymentId}/receipt`)
    .set("Authorization", `Bearer ${manager.token}`);
  assert.equal(denied.status, 403, JSON.stringify(denied.body));
  assert.equal(denied.body.error.code, "PAYMENT_RECEIPT_SCOPE_UNVERIFIABLE");

  const deniedShare = await owner.request
    .post("/api/v1/customer-communications/share-started")
    .set("Authorization", `Bearer ${manager.token}`)
    .send({ type: "PAYMENT_RECEIPT", entityId: paymentId });
  assert.equal(deniedShare.status, 403, JSON.stringify(deniedShare.body));
  assert.equal(deniedShare.body.error.code, "PAYMENT_RECEIPT_SCOPE_UNVERIFIABLE");

  const ownerReceipt = await owner.request
    .get(`/api/v1/customer-payments/${paymentId}/receipt`)
    .set("Authorization", `Bearer ${owner.token}`);
  assert.equal(ownerReceipt.status, 200, JSON.stringify(ownerReceipt.body));
  assert.equal(ownerReceipt.body.data.payment.status, "ACTIVE");
  assert.equal(Number(ownerReceipt.body.data.availableAdvance), 100);
});
