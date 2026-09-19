import { z } from "zod";

const parseDateInput = (value: string) => {
  const dt = new Date(`${value}T00:00:00`);
  return Number.isNaN(dt.getTime()) ? null : dt;
};

export const productionSchema = z.object({
  plantId: z.string().min(1, "Plant is required"),
  brickSizeId: z.string().min(1, "Brick size is required"),
  productionDate: z
    .string()
    .min(1, "Production date is required")
    .refine((value) => {
      const dt = parseDateInput(value);
      if (!dt) return false;
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      return dt.getTime() <= today.getTime();
    }, "Production date cannot be in the future"),
  shift: z.string().optional(),
  machineId: z.string().optional(),
  shiftId: z.string().optional(),
  supervisorUserId: z.string().optional(),
  plannedQuantity: z.preprocess(
    (value) => value === "" || value === undefined ? undefined : value,
    z.coerce.number().int().positive("Planned quantity must be positive").optional()
  ),
  quantityProduced: z.coerce.number().positive("Quantity must be positive"),
  recipeId: z.string().optional(),
  recipeName: z.string().optional(),
  recipeVersion: z.number().optional(),
  notes: z.string().optional(),
  materialConsumptions: z
    .array(
      z.object({
        materialId: z.string().min(1, "Material is required"),
        unitId: z.string().min(1, "Unit is required"),
        quantityConsumed: z.coerce.number().positive("Quantity must be positive"),
        calculatedQuantity: z.coerce.number().positive().optional(),
        isOverridden: z.boolean().optional(),
        overrideReason: z.string().trim().max(300).optional()
      })
    )
    .min(1, "At least one material consumption entry is required")
    .superRefine((rows, ctx) => {
      const seen = new Set<string>();
      rows.forEach((row, index) => {
        if (seen.has(row.materialId)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: [index, "materialId"],
            message: "Duplicate material rows are not allowed"
          });
        } else {
          seen.add(row.materialId);
        }
      });
    })
});

export type ProductionFormValues = z.infer<typeof productionSchema>;
