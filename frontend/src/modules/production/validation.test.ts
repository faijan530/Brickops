import { productionSchema } from "./validation";

describe("productionSchema", () => {
  const base = {
    plantId: "p1",
    brickSizeId: "b1",
    productionDate: new Date().toISOString().slice(0, 10),
    quantityProduced: 100,
    materialConsumptions: [{ materialId: "m1", unitId: "u1", quantityConsumed: 1 }]
  };

  it("rejects future production date", () => {
    const tomorrowDate = new Date();
    tomorrowDate.setDate(tomorrowDate.getDate() + 1);
    const tomorrow = `${tomorrowDate.getFullYear()}-${String(tomorrowDate.getMonth() + 1).padStart(2, "0")}-${String(tomorrowDate.getDate()).padStart(2, "0")}`;
    const parsed = productionSchema.safeParse({ ...base, productionDate: tomorrow });
    expect(parsed.success).toBe(false);
  });

  it("rejects empty or duplicate material consumption rows", () => {
    const empty = productionSchema.safeParse({ ...base, materialConsumptions: [] });
    expect(empty.success).toBe(false);

    const duplicate = productionSchema.safeParse({
      ...base,
      materialConsumptions: [
        { materialId: "m1", unitId: "u1", quantityConsumed: 1 },
        { materialId: "m1", unitId: "u1", quantityConsumed: 2 }
      ]
    });
    expect(duplicate.success).toBe(false);
  });
});
