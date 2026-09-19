import assert from "node:assert/strict";
import test from "node:test";
import { prisma } from "../../src/core/prisma/client";
import { hashPassword } from "../../src/modules/auth/utils/password";
import { CustomerStatementService } from "../../src/modules/customer-statement/service/customer-statement.service";
import { randomMobile, registerTenant } from "../helpers/vendor-test.utils";

async function createPlant(tenantId: string, suffix: string) {
  return prisma.plant.create({
    data: {
      tenantId,
      name: `CS-R01 Plant ${suffix} ${Date.now()}-${Math.random()}`,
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
      fullName: `CS-R01 Manager ${Date.now()}`,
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

async function createBrickAndStock(
  tenantId: string,
  plantId: string,
  suffix: string,
  quantity = 10_000
) {
  const brick = await prisma.brickSize.create({
    data: {
      tenantId,
      name: `CS-R01 Brick ${suffix} ${Date.now()}-${Math.random()}`,
      sizeLabel: "8 Inch",
      status: "ACTIVE"
    }
  });
  await prisma.finishedGoodsStock.create({
    data: {
      tenantId,
      plantId,
      brickSizeId: brick.id,
      availableQuantity: quantity
    }
  });
  return brick;
}

async function createCustomer(
  owner: Awaited<ReturnType<typeof registerTenant>>,
  name: string
) {
  const response = await owner.request
    .post("/api/v1/customers")
    .set("Authorization", `Bearer ${owner.token}`)
    .send({
      name,
      mobile: randomMobile(),
      address: "Pune, Maharashtra"
    });
  assert.equal(response.status, 201, JSON.stringify(response.body));
  return response.body.data as { id: string; name: string };
}

async function createSale(
  owner: Awaited<ReturnType<typeof registerTenant>>,
  input: {
    plantId: string;
    customerId: string;
    brickSizeId: string;
    suffix: string;
    quantity?: number;
    rate?: number;
  }
) {
  const response = await owner.request
    .post("/api/v1/sales")
    .set("Authorization", `Bearer ${owner.token}`)
    .send({
      plantId: input.plantId,
      customerId: input.customerId,
      salesDate: new Date().toISOString(),
      idempotencyKey: `cs-r01-sale-${input.suffix}-${Date.now()}-${Math.random()}`,
      invoiceType: "NON_GST",
      receivedAmount: 0,
      transportCharge: 0,
      items: [{
        brickSizeId: input.brickSizeId,
        quantity: input.quantity ?? 10,
        rate: input.rate ?? 5
      }]
    });
  assert.equal(response.status, 201, JSON.stringify(response.body));
  return response.body.data;
}

async function createPayment(
  owner: Awaited<ReturnType<typeof registerTenant>>,
  customerId: string,
  amount: number,
  suffix: string
) {
  const response = await owner.request
    .post("/api/v1/customer-payments")
    .set("Authorization", `Bearer ${owner.token}`)
    .send({
      customerId,
      amount,
      paymentMethod: "UPI",
      paymentDate: new Date().toISOString(),
      notes: `CS-R01 payment ${suffix}`,
      idempotencyKey: `cs-r01-payment-${suffix}-${Date.now()}-${Math.random()}`
    });
  assert.equal(response.status, 201, JSON.stringify(response.body));
  return response.body.data;
}

test("integration: CS-R01 central authority blocks misleading partial multi-plant statements across view, PDF and share", async () => {
  const owner = await registerTenant();
  const plantA = await createPlant(owner.tenantId, "A");
  const plantB = await createPlant(owner.tenantId, "B");
  const brickA = await createBrickAndStock(owner.tenantId, plantA.id, "A");
  const brickB = await createBrickAndStock(owner.tenantId, plantB.id, "B");
  const customer = await createCustomer(owner, `CS-R01 Multi Plant Buyer ${Date.now()}`);

  await createSale(owner, {
    plantId: plantA.id,
    customerId: customer.id,
    brickSizeId: brickA.id,
    suffix: "A"
  });
  await createSale(owner, {
    plantId: plantB.id,
    customerId: customer.id,
    brickSizeId: brickB.id,
    suffix: "B"
  });
  await createPayment(owner, customer.id, 20, "multi");

  const manager = await createManager(owner, [plantA.id]);

  const view = await owner.request
    .get(`/api/v1/customer-statements/${customer.id}`)
    .set("Authorization", `Bearer ${manager.token}`);
  assert.equal(view.status, 403, JSON.stringify(view.body));
  assert.equal(view.body.error.code, "CUSTOMER_STATEMENT_PLANT_SCOPE_FORBIDDEN");

  const pdf = await owner.request
    .get(`/api/v1/customer-statements/${customer.id}/pdf`)
    .set("Authorization", `Bearer ${manager.token}`);
  assert.equal(pdf.status, 403, JSON.stringify(pdf.body));
  assert.equal(pdf.body.error.code, "CUSTOMER_STATEMENT_PLANT_SCOPE_FORBIDDEN");

  const share = await owner.request
    .post("/api/v1/customer-communications/share-started")
    .set("Authorization", `Bearer ${manager.token}`)
    .send({ type: "STATEMENT", entityId: customer.id });
  assert.equal(share.status, 403, JSON.stringify(share.body));
  assert.equal(share.body.error.code, "CUSTOMER_STATEMENT_PLANT_SCOPE_FORBIDDEN");

  const reminder = await owner.request
    .post("/api/v1/customer-communications/reminder-preview")
    .set("Authorization", `Bearer ${manager.token}`)
    .send({ customerId: customer.id });
  assert.equal(reminder.status, 403, JSON.stringify(reminder.body));
  assert.equal(reminder.body.error.code, "CUSTOMER_STATEMENT_PLANT_SCOPE_FORBIDDEN");

  assert.equal(
    await prisma.auditLog.count({
      where: {
        tenantId: owner.tenantId,
        userId: manager.user.id,
        entityId: customer.id,
        action: { in: ["CUSTOMER_STATEMENT_GENERATED", "SHARE_INITIATED"] }
      }
    }),
    0
  );

  await prisma.userPlant.create({
    data: {
      tenantId: owner.tenantId,
      userId: manager.user.id,
      plantId: plantB.id,
      isActive: true
    }
  });

  const allowed = await owner.request
    .get(`/api/v1/customer-statements/${customer.id}`)
    .set("Authorization", `Bearer ${manager.token}`);
  assert.equal(allowed.status, 200, JSON.stringify(allowed.body));
  assert.ok(
    allowed.body.data.ledger.rows.some((row: any) => row.entryType === "PAYMENT"),
    "tenant-wide/unallocated payment must remain in the full statement once all sale Plants are authorized"
  );

  const allowedShare = await owner.request
    .post("/api/v1/customer-communications/share-started")
    .set("Authorization", `Bearer ${manager.token}`)
    .send({ type: "STATEMENT", entityId: customer.id });
  assert.equal(allowedShare.status, 200, JSON.stringify(allowedShare.body));
  assert.equal(allowedShare.body.data.deliveryStatus, "UNKNOWN_NATIVE_SHARE");
});

test("integration: CS-R01 non-owner fails closed when unallocated customer finance has no sale Plant provenance", async () => {
  const owner = await registerTenant();
  const plant = await createPlant(owner.tenantId, "unallocated");
  const customer = await createCustomer(owner, `CS-R01 Payment Only Buyer ${Date.now()}`);
  await createPayment(owner, customer.id, 100, "payment-only");

  const manager = await createManager(owner, [plant.id]);

  const managerView = await owner.request
    .get(`/api/v1/customer-statements/${customer.id}`)
    .set("Authorization", `Bearer ${manager.token}`);
  assert.equal(managerView.status, 403, JSON.stringify(managerView.body));
  assert.equal(managerView.body.error.code, "CUSTOMER_STATEMENT_SCOPE_UNVERIFIABLE");

  const ownerView = await owner.request
    .get(`/api/v1/customer-statements/${customer.id}`)
    .set("Authorization", `Bearer ${owner.token}`);
  assert.equal(ownerView.status, 200, JSON.stringify(ownerView.body));
  assert.ok(ownerView.body.data.ledger.rows.some((row: any) => row.entryType === "PAYMENT"));
});

test("integration: CS-R01 statement BOLA, date validation, PDF headers/audit and read-only invariants", async () => {
  const owner = await registerTenant();
  const plant = await createPlant(owner.tenantId, "document");
  const brick = await createBrickAndStock(owner.tenantId, plant.id, "document");
  const customer = await createCustomer(owner, `ग्राहक أحمد ${Date.now()}`);

  await createSale(owner, {
    plantId: plant.id,
    customerId: customer.id,
    brickSizeId: brick.id,
    suffix: "unicode",
    quantity: 20,
    rate: 5
  });
  await createPayment(owner, customer.id, 25, "unicode");

  const before = {
    ledgerCount: await prisma.customerLedger.count({ where: { tenantId: owner.tenantId, customerId: customer.id } }),
    saleCount: await prisma.sale.count({ where: { tenantId: owner.tenantId, customerId: customer.id } }),
    paymentCount: await prisma.customerPayment.count({ where: { tenantId: owner.tenantId, customerId: customer.id } }),
    summary: await prisma.customerAccountSummary.findFirstOrThrow({
      where: { tenantId: owner.tenantId, customerId: customer.id }
    }),
    finished: await prisma.finishedGoodsStock.findUniqueOrThrow({
      where: {
        tenantId_plantId_brickSizeId: {
          tenantId: owner.tenantId,
          plantId: plant.id,
          brickSizeId: brick.id
        }
      }
    })
  };

  const badRange = await owner.request
    .get(`/api/v1/customer-statements/${customer.id}`)
    .query({
      dateFrom: "2026-09-19T10:00:00.000Z",
      dateTo: "2026-09-18T10:00:00.000Z"
    })
    .set("Authorization", `Bearer ${owner.token}`);
  assert.equal(badRange.status, 400, JSON.stringify(badRange.body));

  const foreign = await registerTenant();
  const bola = await foreign.request
    .get(`/api/v1/customer-statements/${customer.id}`)
    .set("Authorization", `Bearer ${foreign.token}`);
  assert.equal(bola.status, 404, JSON.stringify(bola.body));
  assert.equal(bola.body.error.code, "CUSTOMER_NOT_FOUND");

  const pdfAuditBefore = await prisma.auditLog.count({
    where: {
      tenantId: owner.tenantId,
      entityType: "customer_statement_pdf",
      entityId: customer.id,
      action: "CUSTOMER_STATEMENT_GENERATED"
    }
  });

  const pdf = await owner.request
    .get(`/api/v1/customer-statements/${customer.id}/pdf`)
    .set("Authorization", `Bearer ${owner.token}`)
    .buffer(true)
    .parse((res: any, callback: (error: Error | null, body?: Buffer) => void) => {
      const chunks: Buffer[] = [];
      res.on("data", (chunk: Buffer) => chunks.push(Buffer.from(chunk)));
      res.on("end", () => callback(null, Buffer.concat(chunks)));
      res.on("error", (error: Error) => callback(error));
    });

  assert.equal(pdf.status, 200, JSON.stringify(pdf.body));
  assert.match(String(pdf.headers["content-type"]), /^application\/pdf/);
  assert.match(String(pdf.headers["content-disposition"]), /filename="/);
  assert.match(String(pdf.headers["content-disposition"]), /filename\*=UTF-8''/);
  assert.equal(pdf.headers["cache-control"], "no-store");
  assert.equal(pdf.headers["x-content-type-options"], "nosniff");
  assert.equal(Number(pdf.headers["content-length"]), Buffer.byteLength(pdf.body));

  const text = Buffer.from(pdf.body).toString("latin1");
  assert.match(text, /\[U\+0917\]/);
  assert.match(text, /\[U\+0623\]/);

  const pdfAuditAfter = await prisma.auditLog.count({
    where: {
      tenantId: owner.tenantId,
      entityType: "customer_statement_pdf",
      entityId: customer.id,
      action: "CUSTOMER_STATEMENT_GENERATED"
    }
  });
  assert.equal(pdfAuditAfter, pdfAuditBefore + 1);

  const after = {
    ledgerCount: await prisma.customerLedger.count({ where: { tenantId: owner.tenantId, customerId: customer.id } }),
    saleCount: await prisma.sale.count({ where: { tenantId: owner.tenantId, customerId: customer.id } }),
    paymentCount: await prisma.customerPayment.count({ where: { tenantId: owner.tenantId, customerId: customer.id } }),
    summary: await prisma.customerAccountSummary.findFirstOrThrow({
      where: { tenantId: owner.tenantId, customerId: customer.id }
    }),
    finished: await prisma.finishedGoodsStock.findUniqueOrThrow({
      where: {
        tenantId_plantId_brickSizeId: {
          tenantId: owner.tenantId,
          plantId: plant.id,
          brickSizeId: brick.id
        }
      }
    })
  };

  assert.equal(after.ledgerCount, before.ledgerCount);
  assert.equal(after.saleCount, before.saleCount);
  assert.equal(after.paymentCount, before.paymentCount);
  assert.equal(String(after.summary.currentOutstanding), String(before.summary.currentOutstanding));
  assert.equal(String(after.summary.totalSales), String(before.summary.totalSales));
  assert.equal(String(after.summary.totalReceived), String(before.summary.totalReceived));
  assert.equal(String(after.finished.availableQuantity), String(before.finished.availableQuantity));
});

test("integration: CS-R01 oversized export is rejected before PDF audit and without financial mutation", async () => {
  const owner = await registerTenant();
  const customer = await createCustomer(owner, `CS-R01 Large Statement ${Date.now()}`);

  const ledgerRows = Array.from({ length: 5001 }, (_, index) => ({
    tenantId: owner.tenantId,
    customerId: customer.id,
    createdBy: owner.userId,
    referenceType: "OPENING_BALANCE" as const,
    referenceId: customer.id,
    entryType: "OPENING_BALANCE" as const,
    debit: 1,
    credit: 0,
    balanceAfter: index + 1,
    notes: "CS-R01 large statement resource guard"
  }));
  await prisma.customerLedger.createMany({ data: ledgerRows });

  const beforeLedger = await prisma.customerLedger.count({
    where: { tenantId: owner.tenantId, customerId: customer.id }
  });
  const auditBefore = await prisma.auditLog.count({
    where: {
      tenantId: owner.tenantId,
      entityType: "customer_statement_pdf",
      entityId: customer.id,
      action: "CUSTOMER_STATEMENT_GENERATED"
    }
  });

  const response = await owner.request
    .get(`/api/v1/customer-statements/${customer.id}/pdf`)
    .set("Authorization", `Bearer ${owner.token}`);

  assert.equal(response.status, 413, JSON.stringify(response.body));
  assert.equal(response.body.error.code, "CUSTOMER_STATEMENT_EXPORT_TOO_LARGE");

  assert.equal(
    await prisma.customerLedger.count({
      where: { tenantId: owner.tenantId, customerId: customer.id }
    }),
    beforeLedger
  );
  assert.equal(
    await prisma.auditLog.count({
      where: {
        tenantId: owner.tenantId,
        entityType: "customer_statement_pdf",
        entityId: customer.id,
        action: "CUSTOMER_STATEMENT_GENERATED"
      }
    }),
    auditBefore
  );

  const service = new CustomerStatementService();
  await assert.rejects(
    () => service.getStatementExport({
      tenantId: owner.tenantId,
      userId: owner.userId,
      customerId: customer.id
    }),
    (error: any) =>
      error?.statusCode === 413 &&
      error?.code === "CUSTOMER_STATEMENT_EXPORT_TOO_LARGE"
  );
});
