import { z } from "zod";

export const dashboardSummaryQuerySchema = z.object({
  body: z.object({}),
  params: z.object({}),
  query: z.object({
    plantId: z.string().uuid().optional()
  })
});

export const dashboardAlertsQuerySchema = z.object({
  body: z.object({}),
  params: z.object({}),
  query: z.object({
    plantId: z.string().uuid().optional(),
    unresolvedOnly: z.coerce.boolean().optional()
  })
});

