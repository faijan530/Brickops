import test from "node:test";
import assert from "node:assert/strict";
import { buildCustomerOutstandingReportPdf } from "../../src/modules/customer-summary/service/customer-outstanding-report-pdf";

test("unit: customer outstanding pdf includes title, pagination, and totals", () => {
  const pdf = buildCustomerOutstandingReportPdf({
    generatedAtLabel: "22 Jun 2026, 04:30 pm",
    paymentStatusLabel: "Due",
    dateRangeLabel: "01 Jun 2026 - 30 Jun 2026",
    summary: {
      totalCustomers: 20,
      totalBilling: 46820,
      totalReceived: 3000,
      totalOutstanding: 43820
    },
    rows: Array.from({ length: 20 }, (_, index) => ({
      index: index + 1,
      customerName: `Customer ${index + 1}`,
      customerMobile: `99999999${String(index).padStart(2, "0")}`,
      district: index % 2 === 0 ? "Rewa" : "Satna",
      totalBilling: 1000 + index,
      totalReceived: index % 3 === 0 ? 0 : 100,
      totalOutstanding: index % 3 === 0 ? 1000 + index : 0,
      lastSaleDate: "22 Jun 2026",
      status: index % 3 === 0 ? "DUE" : "PAID"
    }))
  });

  const content = pdf.toString("utf8");
  assert.match(content, /Customer Outstanding Report/);
  assert.match(content, /Page 1 of 3/);
  assert.match(content, /Page 2 of 3/);
  assert.match(content, /Page 3 of 3/);
  assert.match(content, /Cancelled or void sales are excluded from this report\./);
  assert.match(content, /Total Outstanding/);
});
