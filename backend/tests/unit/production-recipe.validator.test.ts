import assert from "node:assert/strict";
import test from "node:test";
import { createProductionRecipeSchema, listProductionRecipeSchema, updateProductionRecipeSchema } from "../../src/modules/production-recipe/validator/production-recipe.validator";

test("unit: production recipe create validator enforces required fields", () => {
  const parsed = createProductionRecipeSchema.safeParse({
    body: { name: "R1", brickSizeId: "not-uuid", isDefault: true, isActive: true, materials: [] },
    params: {},
    query: {}
  });
  assert.equal(parsed.success, false);
});

test("unit: production recipe update validator accepts optional material updates", () => {
  const parsed = updateProductionRecipeSchema.safeParse({
    body: { name: "R2", isActive: false },
    params: { id: "0d9ba67f-f8ef-4324-95ad-ec396f0f29eb" },
    query: {}
  });
  assert.equal(parsed.success, true);
});

test("unit: production recipe list validator parses boolean/string filters and pagination", () => {
  const parsed = listProductionRecipeSchema.parse({
    body: {},
    params: {},
    query: { page: "2", pageSize: "10", isDefault: "true", isActive: "false" }
  });
  assert.equal(parsed.query.page, 2);
  assert.equal(parsed.query.pageSize, 10);
  assert.equal(parsed.query.isDefault, true);
  assert.equal(parsed.query.isActive, false);
});

test("unit: production recipe validator rejects scientific notation and over-scale consumption", () => {
  const scientific = createProductionRecipeSchema.safeParse({
    body: {
      name: "R-prec",
      brickSizeId: "0d9ba67f-f8ef-4324-95ad-ec396f0f29eb",
      isDefault: false,
      isActive: true,
      materials: [{ materialId: "0d9ba67f-f8ef-4324-95ad-ec396f0f29ea", unitId: "0d9ba67f-f8ef-4324-95ad-ec396f0f29ec", consumptionPerUnit: "1e-2" }]
    },
    params: {},
    query: {}
  });
  assert.equal(scientific.success, false);

  const overScale = createProductionRecipeSchema.safeParse({
    body: {
      name: "R-prec-2",
      brickSizeId: "0d9ba67f-f8ef-4324-95ad-ec396f0f29eb",
      isDefault: false,
      isActive: true,
      materials: [{ materialId: "0d9ba67f-f8ef-4324-95ad-ec396f0f29ea", unitId: "0d9ba67f-f8ef-4324-95ad-ec396f0f29ec", consumptionPerUnit: "0.1234567" }]
    },
    params: {},
    query: {}
  });
  assert.equal(overScale.success, false);
});

