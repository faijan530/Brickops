import test from "node:test";
import assert from "node:assert/strict";
import { calculateSaleTotals } from "../../src/modules/sales/service/sales-calculation";

test("unit: GST calculation is deterministic", () => {
  const totals = calculateSaleTotals({ quantity: 100, rate: 10, transportCharge: 0, invoiceType: "GST", receivedAmount: 0 });
  assert.equal(totals.subtotal.toString(), "1000");
  assert.equal(totals.transportCharge.toString(), "0");
  assert.equal(totals.taxableAmount.toString(), "1000");
  assert.equal(totals.gstAmount.toString(), "180");
  assert.equal(totals.totalAmount.toString(), "1180");
});

test("unit: outstanding calculation matches total - paid", () => {
  const totals = calculateSaleTotals({ quantity: 10, rate: 100, transportCharge: 50, invoiceType: "NON_GST", receivedAmount: 250 });
  assert.equal(totals.taxableAmount.toString(), "1050");
  assert.equal(totals.totalAmount.toString(), "1050");
  assert.equal(totals.dueAmount.toString(), "800");
});

test("unit: payment validation rejects negative or overpayment", () => {
  assert.throws(() => calculateSaleTotals({ quantity: 1, rate: 10, transportCharge: 0, invoiceType: "NON_GST", receivedAmount: -1 }), /cannot be negative/);
  assert.throws(() => calculateSaleTotals({ quantity: 1, rate: 10, transportCharge: 0, invoiceType: "NON_GST", receivedAmount: 11 }), /cannot exceed total amount/);
});

test("unit: transport charge validation rejects negative values", () => {
  assert.throws(() => calculateSaleTotals({ quantity: 1, rate: 10, transportCharge: -0.01, invoiceType: "NON_GST", receivedAmount: 0 }), /transport charge/);
});
