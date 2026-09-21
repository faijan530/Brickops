import assert from "node:assert/strict";
import test from "node:test";
import { prisma } from "../../src/core/prisma/client";
import { CustomerStatementService } from "../../src/modules/customer-statement/service/customer-statement.service";
import { buildCustomerStatementPdf } from "../../src/modules/customer-statement/service/customer-statement-pdf";
import { randomMobile, registerTenant } from "../helpers/vendor-test.utils";

test("integration: CS-R02 financial lifecycle stays itemized, auditable, period-correct and side-effect free", async () => {
  const owner = await registerTenant();

  const plant = await prisma.plant.create({
    data: {
      tenantId: owner.tenantId,
      name: `CS-R02 Plant ${Date.now()}`,
      address: "Industrial Area",
      state: "Maharashtra",
      district: "Pune",
      status: "ACTIVE"
    }
  });
  const brick = await prisma.brickSize.create({
    data: {
      tenantId: owner.tenantId,
      name: `8 Inch CS-R02 Brick ${Date.now()}`,
      sizeLabel: "8 Inch",
      status: "ACTIVE"
    }
  });
  await prisma.finishedGoodsStock.create({
    data: {
      tenantId: owner.tenantId,
      plantId: plant.id,
      brickSizeId: brick.id,
      availableQuantity: 1000
    }
  });

  const customerResponse = await owner.request
    .post("/api/v1/customers")
    .set("Authorization", `Bearer ${owner.token}`)
    .send({
      name: `CS-R02 Buyer ${Date.now()}`,
      mobile: randomMobile(),
      address: "Pune, Maharashtra"
    });
  assert.equal(customerResponse.status, 201, JSON.stringify(customerResponse.body));
  const customerId = customerResponse.body.data.id as string;

  // Sale 1: 10 × Rs 5 + Rs 20 transport = Rs 70 due.
  const sale1 = await owner.request
    .post("/api/v1/sales")
    .set("Authorization", `Bearer ${owner.token}`)
    .send({
      plantId: plant.id,
      customerId,
      salesDate: new Date().toISOString(),
      invoiceType: "NON_GST",
      receivedAmount: 0,
      transportCharge: 20,
      idempotencyKey: `cs-r02-sale-1-${Date.now()}`,
      items: [{ brickSizeId: brick.id, quantity: 10, rate: 5 }]
    });
  assert.equal(sale1.status, 201, JSON.stringify(sale1.body));
  assert.equal(Number(sale1.body.data.totalAmount), 70);

  // Rs 40 payment is posted and then reversed, preserving both historical rows.
  const payment = await owner.request
    .post("/api/v1/customer-payments")
    .set("Authorization", `Bearer ${owner.token}`)
    .send({
      customerId,
      amount: 40,
      paymentMethod: "UPI",
      paymentDate: new Date().toISOString(),
      purpose: "AUTO",
      idempotencyKey: `cs-r02-payment-${Date.now()}`
    });
  assert.equal(payment.status, 201, JSON.stringify(payment.body));
  const paymentId = payment.body.data.id as string;

  const paymentReverse = await owner.request
    .post(`/api/v1/customer-payments/${paymentId}/reverse`)
    .set("Authorization", `Bearer ${owner.token}`)
    .send({
      customerId,
      reason: "CS-R02 verify reversed payment history"
    });
  assert.equal(paymentReverse.status, 200, JSON.stringify(paymentReverse.body));

  // Credit adjustment reduces due by Rs 20; debit adjustment adds Rs 10.
  const creditAdjustment = await owner.request
    .post("/api/v1/customer-ledger/adjustments")
    .set("Authorization", `Bearer ${owner.token}`)
    .send({
      customerId,
      direction: "CREDIT",
      amount: 20,
      adjustmentDate: new Date().toISOString(),
      notes: "CS-R02 goodwill credit",
      idempotencyKey: `cs-r02-credit-${Date.now()}`
    });
  assert.equal(creditAdjustment.status, 201, JSON.stringify(creditAdjustment.body));

  const debitAdjustment = await owner.request
    .post("/api/v1/customer-ledger/adjustments")
    .set("Authorization", `Bearer ${owner.token}`)
    .send({
      customerId,
      direction: "DEBIT",
      amount: 10,
      adjustmentDate: new Date().toISOString(),
      notes: "CS-R02 debit correction",
      idempotencyKey: `cs-r02-debit-${Date.now()}`
    });
  assert.equal(debitAdjustment.status, 201, JSON.stringify(debitAdjustment.body));

  // Pure advance must NOT reduce current outstanding.
  const advancePayment = await owner.request
    .post("/api/v1/customer-payments")
    .set("Authorization", `Bearer ${owner.token}`)
    .send({
      customerId,
      amount: 30,
      paymentMethod: "BANK_TRANSFER",
      paymentDate: new Date().toISOString(),
      purpose: "ADVANCE",
      idempotencyKey: `cs-r02-advance-${Date.now()}`
    });
  assert.equal(advancePayment.status, 201, JSON.stringify(advancePayment.body));

  // Sale 2 is retained historically but voided through cancellation adjustments.
  const sale2 = await owner.request
    .post("/api/v1/sales")
    .set("Authorization", `Bearer ${owner.token}`)
    .send({
      plantId: plant.id,
      customerId,
      salesDate: new Date().toISOString(),
      invoiceType: "NON_GST",
      receivedAmount: 0,
      transportCharge: 0,
      idempotencyKey: `cs-r02-sale-2-${Date.now()}`,
      items: [{ brickSizeId: brick.id, quantity: 5, rate: 4 }]
    });
  assert.equal(sale2.status, 201, JSON.stringify(sale2.body));
  assert.equal(Number(sale2.body.data.totalAmount), 20);

  const cancelSale2 = await owner.request
    .post(`/api/v1/sales/${sale2.body.data.id}/cancel`)
    .set("Authorization", `Bearer ${owner.token}`)
    .send({ idempotencyKey: `cs-r02-cancel-${Date.now()}` });
  assert.equal(cancelSale2.status, 200, JSON.stringify(cancelSale2.body));

  const summary = await prisma.customerAccountSummary.findFirstOrThrow({
    where: { tenantId: owner.tenantId, customerId }
  });
  assert.equal(Number(summary.currentOutstanding), 60);
  assert.equal(Number(summary.availableAdvance), 30);

  const service = new CustomerStatementService();
  const full = await service.getStatementExport({
    tenantId: owner.tenantId,
    userId: owner.userId,
    customerId
  });

  assert.equal(full.summary.closingBalance, 30);
  assert.equal(full.summary.currentOutstanding, 60);
  assert.equal(full.summary.availableAdvance, 30);

  const screen = await service.getStatement({
    tenantId: owner.tenantId,
    userId: owner.userId,
    customerId,
    page: 1,
    pageSize: 100
  });
  assert.equal(screen.statement.closingBalance, 30);
  assert.equal(Number(screen.summary?.currentOutstanding ?? 0), 60);
  assert.equal(Number(screen.summary?.availableAdvance ?? 0), 30);

  const firstSaleTx = full.transactions.find(
    (row) => row.type === "SALE" && row.sale?.invoiceNumber === sale1.body.data.invoiceNumber
  );
  assert.ok(firstSaleTx?.sale);
  assert.equal(firstSaleTx.sale.salesStatus, "COMPLETED");
  assert.equal(firstSaleTx.sale.items.length, 1);
  assert.equal(firstSaleTx.sale.items[0].name, brick.name);
  assert.equal(firstSaleTx.sale.items[0].code, "8 Inch");
  assert.equal(firstSaleTx.sale.items[0].quantity, 10);
  assert.equal(firstSaleTx.sale.items[0].rate, 5);
  assert.equal(firstSaleTx.sale.items[0].amount, 50);
  assert.equal(firstSaleTx.sale.transportCharge, 20);
  assert.equal(firstSaleTx.sale.totalAmount, 70);

  const reversedPayment = full.transactions.find(
    (row) => row.type === "PAYMENT" && row.paymentStatus === "REVERSED"
  );
  assert.ok(reversedPayment);
  assert.equal(reversedPayment.paymentMethod, "UPI");
  assert.equal(reversedPayment.credit, 40);

  const cancelledSaleTx = full.transactions.find(
    (row) => row.type === "SALE" && row.sale?.invoiceNumber === sale2.body.data.invoiceNumber
  );
  assert.ok(cancelledSaleTx?.sale);
  assert.equal(cancelledSaleTx.sale.salesStatus, "CANCELLED");
  assert.ok(
    full.transactions.some(
      (row) =>
        row.type === "ADJUSTMENT" &&
        row.reference === cancelledSaleTx.reference &&
        row.credit === 20
    ),
    "cancelled sale must retain its explicit ledger reversal"
  );

  // Material summary counts only non-cancelled sale quantity.
  const material = full.materialSummary.find((row) => row.name === brick.name);
  assert.ok(material);
  assert.equal(material.quantity, 10);

  assert.ok(
    full.transactions.some((row) => row.type === "ADJUSTMENT" && row.note === "CS-R02 goodwill credit")
  );
  assert.ok(
    full.transactions.some((row) => row.type === "ADJUSTMENT" && row.note === "CS-R02 debit correction")
  );

  const fullPdfText = buildCustomerStatementPdf(full).toString("latin1");
  assert.match(fullPdfText, /8 Inch/);
  assert.match(fullPdfText, /Transportation/);
  assert.match(fullPdfText, /Invoice Total/);
  assert.match(fullPdfText, /PAYMENT REV/);
  assert.match(fullPdfText, /REVERSED/);
  assert.match(fullPdfText, /VOID/);
  assert.match(fullPdfText, /Current Outstanding/);
  assert.match(fullPdfText, /Customer Advance/);
  assert.match(fullPdfText, /Page 1 of 1/);
  assert.doesNotMatch(fullPdfText, /BRICKOPS/i);

  // Lock the established accounting-period policy: statement date filters use
  // immutable ledger posting timestamps. Move only the first sale ledger into
  // the opening period; related business dates remain display metadata.
  const firstSaleLedger = await prisma.customerLedger.findFirstOrThrow({
    where: {
      tenantId: owner.tenantId,
      customerId,
      entryType: "SALE",
      referenceId: sale1.body.data.id
    }
  });
  const oldPostingDate = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000);
  await prisma.customerLedger.update({
    where: { id: firstSaleLedger.id },
    data: { createdAt: oldPostingDate }
  });

  const dateFrom = new Date(Date.now() - 60 * 60 * 1000).toISOString();
  const dateTo = new Date(Date.now() + 60 * 60 * 1000).toISOString();
  const filtered = await service.getStatementExport({
    tenantId: owner.tenantId,
    userId: owner.userId,
    customerId,
    dateFrom,
    dateTo
  });

  assert.equal(filtered.summary.openingBalance, 70);
  assert.equal(filtered.summary.closingBalance, 30);
  assert.equal(filtered.summary.currentOutstanding, 60);
  assert.equal(filtered.summary.availableAdvance, 30);
  assert.ok(
    !filtered.transactions.some(
      (row) => row.type === "SALE" && row.sale?.invoiceNumber === sale1.body.data.invoiceNumber
    )
  );

  const beforeRead = {
    ledger: await prisma.customerLedger.count({ where: { tenantId: owner.tenantId, customerId } }),
    sales: await prisma.sale.count({ where: { tenantId: owner.tenantId, customerId } }),
    payments: await prisma.customerPayment.count({ where: { tenantId: owner.tenantId, customerId } }),
    summary: await prisma.customerAccountSummary.findFirstOrThrow({
      where: { tenantId: owner.tenantId, customerId }
    }),
    stock: await prisma.finishedGoodsStock.findUniqueOrThrow({
      where: {
        tenantId_plantId_brickSizeId: {
          tenantId: owner.tenantId,
          plantId: plant.id,
          brickSizeId: brick.id
        }
      }
    })
  };

  const filteredHttp = await owner.request
    .get(`/api/v1/customer-statements/${customerId}/pdf`)
    .query({ dateFrom, dateTo })
    .set("Authorization", `Bearer ${owner.token}`);
  assert.equal(filteredHttp.status, 200, JSON.stringify(filteredHttp.body));
  assert.match(String(filteredHttp.headers["content-type"]), /^application\/pdf/);
  assert.match(String(filteredHttp.headers["content-disposition"]), /-to-/);
  assert.match(String(filteredHttp.headers["content-disposition"]), /filename\*=UTF-8''/);

  const afterRead = {
    ledger: await prisma.customerLedger.count({ where: { tenantId: owner.tenantId, customerId } }),
    sales: await prisma.sale.count({ where: { tenantId: owner.tenantId, customerId } }),
    payments: await prisma.customerPayment.count({ where: { tenantId: owner.tenantId, customerId } }),
    summary: await prisma.customerAccountSummary.findFirstOrThrow({
      where: { tenantId: owner.tenantId, customerId }
    }),
    stock: await prisma.finishedGoodsStock.findUniqueOrThrow({
      where: {
        tenantId_plantId_brickSizeId: {
          tenantId: owner.tenantId,
          plantId: plant.id,
          brickSizeId: brick.id
        }
      }
    })
  };

  assert.equal(afterRead.ledger, beforeRead.ledger);
  assert.equal(afterRead.sales, beforeRead.sales);
  assert.equal(afterRead.payments, beforeRead.payments);
  assert.equal(String(afterRead.summary.currentOutstanding), String(beforeRead.summary.currentOutstanding));
  assert.equal(String(afterRead.summary.availableAdvance), String(beforeRead.summary.availableAdvance));
  assert.equal(String(afterRead.summary.totalSales), String(beforeRead.summary.totalSales));
  assert.equal(String(afterRead.summary.totalReceived), String(beforeRead.summary.totalReceived));
  assert.equal(String(afterRead.stock.availableQuantity), String(beforeRead.stock.availableQuantity));
});


test("integration: CS-R02 GST statement uses immutable invoice snapshot amounts", async () => {
  const owner = await registerTenant();
  const validSellerGstin = "27ABCDE1234F1Z0";

  const plant = await prisma.plant.create({
    data: {
      tenantId: owner.tenantId,
      name: `CS-R02 GST Plant ${Date.now()}`,
      address: "Pune, Maharashtra",
      state: "Maharashtra",
      district: "Pune",
      status: "ACTIVE"
    }
  });
  await prisma.userPlant.create({
    data: {
      tenantId: owner.tenantId,
      userId: owner.userId,
      plantId: plant.id,
      isActive: true
    }
  });
  const brick = await prisma.brickSize.create({
    data: {
      tenantId: owner.tenantId,
      name: `CS-R02 GST Brick ${Date.now()}`,
      sizeLabel: "4x8",
      status: "ACTIVE"
    }
  });
  const customer = await prisma.customer.create({
    data: {
      tenantId: owner.tenantId,
      name: `CS-R02 GST Buyer ${Date.now()}`,
      state: "Maharashtra",
      address: "Pune, Maharashtra",
      status: "ACTIVE"
    }
  });
  await prisma.finishedGoodsStock.create({
    data: {
      tenantId: owner.tenantId,
      plantId: plant.id,
      brickSizeId: brick.id,
      availableQuantity: 100
    }
  });

  const registration = await owner.request
    .put("/api/v1/sales/gst/registration")
    .set("Authorization", `Bearer ${owner.token}`)
    .send({
      plantId: plant.id,
      gstRegistered: true,
      gstin: validSellerGstin,
      legalName: "CS-R02 GST Industries",
      address: "Pune, Maharashtra",
      stateCode: "27"
    });
  assert.equal(registration.status, 200, JSON.stringify(registration.body));

  const profile = await owner.request
    .put("/api/v1/sales/gst/item-profile")
    .set("Authorization", `Bearer ${owner.token}`)
    .send({
      itemType: "FINISHED_GOOD",
      brickSizeId: brick.id,
      hsnCode: "6815",
      taxability: "TAXABLE",
      gstRate: 18,
      sourceNote: "CS-R02 statement GST fixture"
    });
  assert.equal(profile.status, 200, JSON.stringify(profile.body));

  const sale = await owner.request
    .post("/api/v1/sales")
    .set("Authorization", `Bearer ${owner.token}`)
    .send({
      plantId: plant.id,
      customerId: customer.id,
      salesDate: new Date().toISOString(),
      idempotencyKey: `cs-r02-gst-sale-${Date.now()}`,
      invoiceType: "GST",
      pricingTaxMode: "EXCLUSIVE_OF_TAX",
      transportCharge: 100,
      items: [{
        itemType: "FINISHED_GOOD",
        brickSizeId: brick.id,
        quantity: 10,
        rate: 100
      }]
    });
  assert.equal(sale.status, 201, JSON.stringify(sale.body));

  const statement = await new CustomerStatementService().getStatementExport({
    tenantId: owner.tenantId,
    userId: owner.userId,
    customerId: customer.id
  });

  const saleTx = statement.transactions.find(
    (row) => row.type === "SALE" && row.sale?.invoiceNumber === sale.body.data.invoiceNumber
  );
  assert.ok(saleTx?.sale);
  assert.equal(saleTx.sale.items.length, 1);
  assert.equal(saleTx.sale.items[0].quantity, 10);
  assert.equal(saleTx.sale.items[0].rate, 100);
  assert.equal(saleTx.sale.items[0].amount, 1000);
  assert.equal(saleTx.sale.transportCharge, 100);
  assert.equal(saleTx.sale.gstAmount, 198);
  assert.equal(saleTx.sale.totalAmount, 1298);

  const pdfText = buildCustomerStatementPdf(statement).toString("latin1");
  assert.match(pdfText, /GST/);
  assert.match(pdfText, /Transportation/);
  assert.match(pdfText, /Invoice Total/);
  assert.match(pdfText, /4x8/);
});
