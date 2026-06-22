import test from "node:test";
import assert from "node:assert/strict";
import { listSalesSchema } from "../../src/modules/sales/validator/sales.validator";

test("unit: sales list validator supports payment status and date filters", () => {
  const parsed = listSalesSchema.parse({
    params: {},
    body: {},
    query: {
      search: "Acme",
      invoiceNumber: "INV-2026-000123",
      salesDateFrom: "2026-06-01T00:00:00.000Z",
      salesDateTo: "2026-06-30T23:59:59.999Z",
      paymentStatus: "DUE",
      page: "2",
      pageSize: "20"
    }
  });

  assert.equal(parsed.query.paymentStatus, "DUE");
  assert.equal(parsed.query.page, 2);
  assert.equal(parsed.query.pageSize, 20);
});
