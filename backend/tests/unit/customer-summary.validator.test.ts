import test from "node:test";
import assert from "node:assert/strict";
import { listCustomerOutstandingSchema } from "../../src/modules/customer-summary/validator/customer-summary.validator";

test("customer summary validator accepts outstanding filters and pagination", () => {
  const parsed = listCustomerOutstandingSchema.parse({
    body: {},
    params: {},
    query: {
      page: "1",
      pageSize: "20",
      search: "buyer",
      state: "UP",
      district: "Kanpur",
      minOutstanding: "100",
      maxOutstanding: "5000",
      overdueOnly: "true",
      overdueDays: "30",
      salesDateFrom: "2026-06-01T00:00:00.000Z",
      salesDateTo: "2026-06-30T23:59:59.999Z",
      paymentStatus: "DUE"
    }
  });

  assert.equal(parsed.query.page, 1);
  assert.equal(parsed.query.pageSize, 20);
  assert.equal(parsed.query.overdueOnly, true);
  assert.equal(parsed.query.overdueDays, 30);
  assert.equal(parsed.query.paymentStatus, "DUE");
});

test("customer summary validator rejects reversed sales date range", () => {
  assert.throws(
    () =>
      listCustomerOutstandingSchema.parse({
        body: {},
        params: {},
        query: {
          salesDateFrom: "2026-06-30T23:59:59.999Z",
          salesDateTo: "2026-06-01T00:00:00.000Z"
        }
      }),
    /salesDateFrom cannot be after salesDateTo/
  );
});
