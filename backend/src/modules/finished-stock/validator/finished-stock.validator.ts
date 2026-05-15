import { z } from "zod";

export const listFinishedStockSchema = z.object({
  body: z.object({}),
  params: z.object({}),
  query: z.object({
    plantId: z.string().uuid().optional(),
    brickSizeId: z.string().uuid().optional(),
    search: z.string().max(100).optional(),
    page: z.coerce.number().int().positive().optional(),
    pageSize: z.coerce.number().int().min(1).max(200).optional()
  })
});

export const summaryFinishedStockSchema = z.object({
  body: z.object({}),
  params: z.object({}),
  query: z.object({
    plantId: z.string().uuid().optional()
  })
});

