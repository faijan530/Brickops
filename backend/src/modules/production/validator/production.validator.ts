import { z } from "zod";

const materialConsumptionSchema = z.object({
  materialId: z.string().uuid(),
  unitId: z.string().uuid(),
  quantityConsumed: z.number().positive("Consumed quantity must be greater than zero")
});

export const createProductionSchema = z.object({
  body: z.object({
    plantId: z.string().uuid(),
    brickSizeId: z.string().uuid(),
    productionDate: z.string().datetime(),
    shift: z.string().optional(),
    quantityProduced: z.number().positive(),
    notes: z.string().optional(),
    idempotencyKey: z.string().min(1),
    materialConsumptions: z.array(materialConsumptionSchema).min(1, "At least one material consumption entry is required")
  }),
  params: z.object({}),
  query: z.object({})
}).superRefine((input, ctx) => {
  const productionAt = new Date(input.body.productionDate);
  if (Number.isNaN(productionAt.getTime())) {
    return;
  }

  if (productionAt.getTime() > Date.now()) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["body", "productionDate"],
      message: "Production date cannot be in the future"
    });
  }

  const seenMaterialIds = new Set<string>();
  input.body.materialConsumptions.forEach((row, index) => {
    if (seenMaterialIds.has(row.materialId)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["body", "materialConsumptions", index, "materialId"],
        message: "Duplicate material rows are not allowed"
      });
    } else {
      seenMaterialIds.add(row.materialId);
    }
  });
});
