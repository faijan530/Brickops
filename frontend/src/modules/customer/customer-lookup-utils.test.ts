import { describe, expect, it } from "vitest";
import { filterLookupRows, normalizeLookupText, orderRecentCustomerIds } from "./customer-lookup-utils";

describe("customer lookup utils", () => {
  it("normalizes lookup text", () => {
    expect(normalizeLookupText("  ABC  ")).toBe("abc");
  });

  it("filters rows by name/mobile/gstin/district", () => {
    const rows = [
      { id: "1", name: "Alpha Traders", mobile: "99999", gstin: "22AAAAA0000A1Z5", district: "Rewa" },
      { id: "2", name: "Beta", mobile: "88888", gstin: "33BBBBB0000B1Z6", district: "Bhopal" }
    ];
    expect(filterLookupRows(rows, "alpha")).toHaveLength(1);
    expect(filterLookupRows(rows, "88888")).toHaveLength(1);
    expect(filterLookupRows(rows, "Bhopal")).toHaveLength(1);
  });

  it("orders recents with dedupe and max size", () => {
    const recent = ["a", "b", "c"];
    expect(orderRecentCustomerIds(recent, "b", 3)).toEqual(["b", "a", "c"]);
    expect(orderRecentCustomerIds(recent, "d", 3)).toEqual(["d", "a", "b"]);
  });
});
