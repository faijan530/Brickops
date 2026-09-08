import { describe, expect, it } from "vitest";
import { normalizeAndValidatePlantCreation } from "./validation";

describe("P2C-12.2 plant creation validation", () => {
  it("normalizes valid plant data", () => {
    const result = normalizeAndValidatePlantCreation({
      name: "  Rewa Plant  ",
      address: "  Industrial Area, Rewa  ",
      state: " Madhya Pradesh ",
      district: " Rewa ",
      mobile: "9876543210"
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.payload).toEqual({
      name: "Rewa Plant",
      address: "Industrial Area, Rewa",
      state: "Madhya Pradesh",
      district: "Rewa",
      mobile: "9876543210"
    });
  });

  it("rejects invalid required fields and Indian mobile", () => {
    expect(normalizeAndValidatePlantCreation({ name: "X", address: "Valid address", state: "MP", district: "Rewa" }).ok).toBe(false);
    expect(normalizeAndValidatePlantCreation({ name: "Plant A", address: "bad", state: "MP", district: "Rewa" }).ok).toBe(false);
    const invalidMobile = normalizeAndValidatePlantCreation({
      name: "Plant A",
      address: "Industrial Area",
      state: "MP",
      district: "Rewa",
      mobile: "1234567890"
    });
    expect(invalidMobile.ok).toBe(false);
    if (!invalidMobile.ok) expect(invalidMobile.message).toMatch(/mobile/i);
  });
});
