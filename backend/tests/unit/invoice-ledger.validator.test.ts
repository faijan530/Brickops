import test from "node:test";
import assert from "node:assert/strict";
import { listSalesLedgerSchema } from "../../src/modules/sales-ledger/validator/sales-ledger.validator";
import { listInvoicesSchema } from "../../src/modules/invoice/validator/invoice.validator";

test("unit: sales ledger validator supports SALE_CANCELLED and pagination", () => {
  const parsed = listSalesLedgerSchema.parse({
    params: { saleId: "11111111-1111-1111-1111-111111111111" },
    query: { page: "2", pageSize: "25", ledgerType: "SALE_CANCELLED", search: "cancel" },
    body: {}
  });
  assert.equal(parsed.query.page, 2);
  assert.equal(parsed.query.pageSize, 25);
  assert.equal(parsed.query.ledgerType, "SALE_CANCELLED");
});

test("unit: invoices list validator supports filters", () => {
  const parsed = listInvoicesSchema.parse({
    params: {},
    body: {},
    query: {
      plantId: "11111111-1111-1111-1111-111111111111",
      invoiceType: "GST",
      search: "INV-2026",
      page: "1",
      pageSize: "20"
    }
  });
  assert.equal(parsed.query.invoiceType, "GST");
  assert.equal(parsed.query.page, 1);
});
