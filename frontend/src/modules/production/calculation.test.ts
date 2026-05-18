import { calculateFromRecipe, roundCalculatedQuantity, roundCostMoney, roundCostPerBrick } from "./calculation";

describe("production calculation policy", () => {
  it("rounds deterministically to 3 decimals", () => {
    expect(roundCalculatedQuantity(1.2344)).toBe(1.234);
    expect(roundCalculatedQuantity(1.2345)).toBe(1.235);
  });

  it("calculates per-brick recipe consumption deterministically", () => {
    const rows = calculateFromRecipe(
      {
        id: "r1",
        name: "R1",
        brickSizeId: "b1",
        isDefault: true,
        isActive: true,
        version: 1,
        materials: [
          { id: "rm1", materialId: "m1", unitId: "u1", consumptionPerUnit: "0.205", material: { id: "m1", name: "Clay" }, unit: { id: "u1", code: "KG", name: "Kilogram" } }
        ]
      },
      100
    );
    expect(rows[0].calculatedQuantity).toBe("20.500");
  });

  it("rounds cost deterministically for preview parity", () => {
    expect(roundCostMoney(10.234)).toBe(10.23);
    expect(roundCostMoney(10.235)).toBe(10.24);
    expect(roundCostPerBrick(0.12344)).toBe(0.1234);
    expect(roundCostPerBrick(0.12345)).toBe(0.1235);
  });
});
