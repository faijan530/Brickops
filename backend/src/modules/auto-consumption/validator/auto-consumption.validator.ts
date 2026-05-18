import { z } from "zod";

export const calculateAutoConsumptionSchema = z.object({
  body: z.object({
    brickSizeId: z.string().uuid(),
    quantityProduced: z.coerce.number().positive(),
    recipeId: z.string().uuid().optional()
  }),
  params: z.object({}),
  query: z.object({})
});
