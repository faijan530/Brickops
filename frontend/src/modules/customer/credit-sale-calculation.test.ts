import { describe, expect, it } from "vitest";
import { computeCreditSalePreview } from "./credit-sale-calculation";

describe("computeCreditSalePreview", () => {
  it("returns FULLY_PAID when received equals total", () => {
    const out = computeCreditSalePreview({ totalAmount: 1000, receivedAmount: 1000, currentOutstanding: 200 });
    expect(out.mode).toBe("FULLY_PAID");
    expect(out.pendingAmount).toBe(0);
    expect(out.projectedOutstanding).toBe(200);
  });

  it("returns PARTIAL and deterministic pending amount", () => {
    const out = computeCreditSalePreview({ totalAmount: 1000, receivedAmount: 250, currentOutstanding: 200 });
    expect(out.mode).toBe("PARTIAL");
    expect(out.pendingAmount).toBe(750);
    expect(out.projectedOutstanding).toBe(950);
  });

  it("returns DUE when no amount received", () => {
    const out = computeCreditSalePreview({ totalAmount: 650, receivedAmount: 0, currentOutstanding: 100 });
    expect(out.mode).toBe("DUE");
    expect(out.pendingAmount).toBe(650);
    expect(out.projectedOutstanding).toBe(750);
  });
});
