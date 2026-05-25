import { z } from "zod";

export const expenseDashboardQuerySchema = z.object({
  body: z.object({}),
  params: z.object({}),
  query: z.object({
    plantId: z.string().uuid().optional(),
    dateFrom: z.string().datetime().optional(),
    dateTo: z.string().datetime().optional()
  })
});
