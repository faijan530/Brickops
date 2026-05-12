import { z } from "zod";

export const inventorySyncQuerySchema = z.object({
  body: z.object({}),
  params: z.object({}),
  query: z.object({
    plantId: z.string().uuid().optional()
  })
});
