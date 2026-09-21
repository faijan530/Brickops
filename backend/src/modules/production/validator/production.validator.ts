import { z } from "zod";

const materialConsumptionSchema = z.object({
  materialId: z.string().uuid(),
  unitId: z.string().uuid(),
  quantityConsumed: z.coerce.number().positive("Consumed quantity must be greater than zero"),
  calculatedQuantity: z.coerce.number().positive("Calculated quantity must be greater than zero").optional(),
  isOverridden: z.boolean().optional(),
  overrideReason: z.string().trim().min(3, "Override reason must be at least 3 characters").max(300).optional()
});

export const createProductionSchema = z.object({
  body: z.object({
    plantId: z.string().uuid(),
    brickSizeId: z.string().uuid(),
    productionDate: z.string().datetime(),
    shift: z.string().trim().max(100).optional(),
    machineId: z.string().uuid().optional(),
    shiftId: z.string().uuid().optional(),
    supervisorUserId: z.string().uuid().optional(),
    plannedQuantity: z.coerce.number().int().positive().optional(),
    correctionOfProductionId: z.string().uuid().optional(),
    quantityProduced: z.coerce.number().positive(),
    recipeId: z.string().uuid().optional(),
    recipeName: z.string().optional(),
    recipeVersion: z.coerce.number().int().positive().optional(),
    notes: z.string().optional(),
    idempotencyKey: z.string().min(1),
    materialConsumptions: z.array(materialConsumptionSchema).min(1, "At least one material consumption entry is required")
  }),
  params: z.object({}),
  query: z.object({})
}).superRefine((input, ctx) => {
  const productionAt = new Date(input.body.productionDate);
  if (Number.isNaN(productionAt.getTime())) return;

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

export const productionCostPreviewSchema = z.object({
  body: z.object({
    plantId: z.string().uuid(),
    quantityProduced: z.coerce.number().positive(),
    materialConsumptions: z.array(z.object({
      materialId: z.string().uuid(),
      quantityConsumed: z.coerce.number().positive(),
      calculatedQuantity: z.coerce.number().positive().optional(),
      isOverridden: z.boolean().optional(),
      overrideReason: z.string().trim().max(300).optional()
    })).min(1)
  }),
  params: z.object({}),
  query: z.object({})
});


export const reverseProductionSchema = z.object({
  body: z.object({
    reason: z.string().trim().min(3, "Reversal reason must be at least 3 characters").max(500),
    idempotencyKey: z.string().trim().min(8).max(128)
  }).strict(),
  params: z.object({ id: z.string().uuid() }),
  query: z.object({})
});


export const listProductionsSchema = z.object({
  body: z.object({}).default({}),
  params: z.object({}),
  query: z.object({
    page: z.coerce.number().int().min(1).optional(),
    pageSize: z.coerce.number().int().min(1).max(200).optional(),
    plantId: z.string().uuid().optional(),
    dateFrom: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    dateTo: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    brickSizeId: z.string().uuid().optional(),
    recipeId: z.string().uuid().optional(),
    machineId: z.string().uuid().optional(),
    shiftId: z.string().uuid().optional(),
    legacyShift: z.string().trim().min(1).max(100).optional(),
    supervisorUserId: z.string().uuid().optional(),
    status: z.enum(["POSTED", "REVERSED"]).optional(),
    hasMaterialOverride: z.enum(["true", "false"]).optional()
  }).strict()
});
