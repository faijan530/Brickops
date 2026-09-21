import { afterEach, describe, expect, it, vi } from "vitest";
import {
  buildInvoiceShareMessage,
  buildReceiptShareMessage,
  buildStatementShareMessage,
  normalizeIndianMobile,
  safeShareFileName,
  sharePdfOnWeb
} from "./share";

afterEach(() => {
  vi.restoreAllMocks();
  Object.defineProperty(navigator, "share", { configurable: true, value: undefined });
  Object.defineProperty(navigator, "canShare", { configurable: true, value: undefined });
});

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


describe("P2C-02 web share runtime fallback", () => {
  const installUrlMocks = () => {
    Object.defineProperty(URL, "createObjectURL", {
      configurable: true,
      value: vi.fn(() => "blob:brickops-test")
    });
    Object.defineProperty(URL, "revokeObjectURL", {
      configurable: true,
      value: vi.fn()
    });
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => undefined);
  };

  it("uses native Web Share when file sharing is available", async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "share", { configurable: true, value: share });
    Object.defineProperty(navigator, "canShare", {
      configurable: true,
      value: vi.fn(() => true)
    });
    const open = vi.spyOn(window, "open").mockImplementation(() => null);

    const result = await sharePdfOnWeb({
      blob: new Blob(["pdf"], { type: "application/pdf" }),
      fileName: "invoice.pdf",
      title: "Invoice",
      message: "Customer message",
      mobile: "9876543210"
    });

    expect(result).toEqual({ started: true, message: "Share opened." });
    expect(share).toHaveBeenCalledTimes(1);
    expect(share).toHaveBeenCalledWith(expect.objectContaining({
      title: "Invoice",
      text: "Customer message"
    }));
    expect(open).not.toHaveBeenCalled();
  });

  it("does not record a started share when the user cancels native Web Share", async () => {
    const abort = Object.assign(new Error("cancelled"), { name: "AbortError" });
    const share = vi.fn().mockRejectedValue(abort);
    Object.defineProperty(navigator, "share", { configurable: true, value: share });
    Object.defineProperty(navigator, "canShare", {
      configurable: true,
      value: vi.fn(() => true)
    });
    const open = vi.spyOn(window, "open").mockImplementation(() => null);

    const result = await sharePdfOnWeb({
      blob: new Blob(["pdf"], { type: "application/pdf" }),
      fileName: "invoice.pdf",
      title: "Invoice",
      message: "Customer message"
    });

    expect(result).toEqual({ started: false, message: "Share cancelled." });
    expect(open).not.toHaveBeenCalled();
  });

  it("falls back to PDF download and generic WhatsApp when native file share fails and no valid phone exists", async () => {
    installUrlMocks();
    const share = vi.fn().mockRejectedValue(new Error("native share unavailable"));
    Object.defineProperty(navigator, "share", { configurable: true, value: share });
    Object.defineProperty(navigator, "canShare", {
      configurable: true,
      value: vi.fn(() => true)
    });
    const open = vi.spyOn(window, "open").mockImplementation(() => ({} as Window));

    const result = await sharePdfOnWeb({
      blob: new Blob(["pdf"], { type: "application/pdf" }),
      fileName: "../../statement?.pdf",
      title: "Statement",
      message: "Edited customer message",
      mobile: "123"
    });

    expect(result.started).toBe(true);
    expect(result.message).toContain("PDF downloaded");
    expect(HTMLAnchorElement.prototype.click).toHaveBeenCalled();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:brickops-test");
    expect(open).toHaveBeenCalledWith(
      expect.stringMatching(/^https:\/\/wa\.me\/\?text=/),
      "_blank",
      "noopener,noreferrer"
    );
    expect(String(vi.mocked(open).mock.calls[0]?.[0])).toContain(
      encodeURIComponent("Edited customer message")
    );
  });
});
