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

export const availabilityFinishedStockSchema = z.object({
  body: z.object({}),
  params: z.object({}),
  query: z.object({
    plantId: z.string().uuid(),
    brickSizeIds: z
      .string()
      .min(1)
      .transform((value) => value.split(",").map((id) => id.trim()).filter(Boolean))
      .refine((ids) => ids.length > 0 && ids.length <= 200, "brickSizeIds must contain 1-200 ids")
      .refine((ids) => ids.every((id) => z.string().uuid().safeParse(id).success), "brickSizeIds must be valid UUIDs")
  })
});
