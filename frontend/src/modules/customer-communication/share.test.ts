import { describe, expect, it } from "vitest";
import {
  buildInvoiceShareMessage,
  buildReceiptShareMessage,
  buildStatementShareMessage,
  normalizeIndianMobile,
  safeShareFileName
} from "./share";

describe("P2C-02 customer communication templates", () => {
  it("normalizes only valid saved Indian mobile numbers", () => {
    expect(normalizeIndianMobile("9876543210")).toBe("919876543210");
    expect(normalizeIndianMobile(undefined)).toBeNull();
    expect(normalizeIndianMobile("123")).toBeNull();
  });

  it("never presents a negative/credit balance as customer due", () => {
    const message = buildStatementShareMessage({
      businessName: "BrickOps Demo",
      customerName: "Customer One",
      outstanding: -500
    });
    expect(message).toContain("₹0.00");
    expect(message).not.toContain("-₹");
  });

  it("labels reversed payment receipts instead of claiming money was received", () => {
    const message = buildReceiptShareMessage({
      businessName: "BrickOps Demo",
      customerName: "Customer One",
      receiptNumber: "PAY-20260902-ABCDEF12",
      amount: 1250,
      currentOutstanding: 2500,
      status: "REVERSED"
    });
    expect(message).toContain("REVERSED");
    expect(message).not.toContain("Payment received from");
  });

  it("labels active receipt balance as current", () => {
    const message = buildReceiptShareMessage({
      businessName: "Plant Business",
      customerName: "Customer One",
      receiptNumber: "PAY-1",
      amount: 1000,
      currentOutstanding: 1750,
      status: "ACTIVE"
    });
    expect(message).toContain("Current outstanding:");
    expect(message).not.toContain("Remaining outstanding:");
  });

  it("builds a concise invoice message from authoritative values supplied by the sale surface", () => {
    const message = buildInvoiceShareMessage({
      businessName: "BrickOps Demo",
      invoiceNumber: "INV-101",
      customerName: "Customer One",
      totalAmount: 2500
    });
    expect(message).toContain("INV-101");
    expect(message).toContain("₹2,500.00");
  });
});


  it("sanitizes browser share filenames before File/download use", () => {
    expect(safeShareFileName("../../Customer (A)/statement?.pdf")).toBe(".._.._Customer__A__statement_.pdf");
    expect(safeShareFileName("")).toBe("document.pdf");
    expect(safeShareFileName("a".repeat(200) + ".pdf").length).toBeLessThanOrEqual(120);
  });
