import { z } from "zod";

export const listMaterialStockSchema = z.object({
  body: z.object({}),
  params: z.object({}),
  query: z.object({
    plantId: z.string().uuid().optional(),
    lowOnly: z.enum(["true", "false"]).optional()
  })
});

export const updateLowStockThresholdSchema = z.object({
  body: z.object({
    lowStockThreshold: z.coerce.number().min(0).max(999999999)
  }),
  params: z.object({
    id: z.string().uuid()
  }),
  query: z.object({})
});

