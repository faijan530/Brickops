import test from "node:test";
import assert from "node:assert/strict";
import { buildSalesReportPdf } from "../../src/modules/sales/service/sales-report-pdf";

test("unit: sales report pdf paginates across pages and prints page footers", () => {
  const pdf = buildSalesReportPdf({
    generatedAtLabel: "22 Jun 2026, 04:30 pm",
    paymentStatusLabel: "Due",
    dateRangeLabel: "01 Jun 2026 - 30 Jun 2026",
    summary: {
      salesRecords: 20,
      totalBilling: 20000,
      totalReceived: 5000,
      totalDue: 15000
    },
    rows: Array.from({ length: 20 }, (_, index) => ({
      index: index + 1,
      salesDate: "19/06/2026",
      invoiceNumber: `INV-2026-${String(index + 1).padStart(6, "0")}`,
      customerName: `Customer ${index + 1}`,
      customerMobile: `99999999${String(index).padStart(2, "0")}`,
      brickSize: "8 Inch Brick",
      quantity: 1000 + index,
      totalAmount: 1000 + index,
      paidAmount: index % 2 === 0 ? 0 : 100,
      dueAmount: index % 2 === 0 ? 1000 + index : 900 + index,
      status: "DUE"
    }))
  });

  const text = pdf.toString("utf8");
  assert.match(text, /Sales Report/);
  assert.match(text, /Page 1 of 3/);
  assert.match(text, /Page 2 of 3/);
  assert.match(text, /Page 3 of 3/);
  assert.match(text, /Cancelled or void sales are excluded from this report\./);
});
