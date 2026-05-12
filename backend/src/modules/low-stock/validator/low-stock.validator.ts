import { z } from "zod";

export const listLowStockSchema = z.object({
  body: z.object({}),
  params: z.object({}),
  query: z.object({
    plantId: z.string().uuid().optional()
  })
});

