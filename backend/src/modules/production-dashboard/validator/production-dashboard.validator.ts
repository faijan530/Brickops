import { z } from "zod";

export const getProductionDashboardSummarySchema = z.object({
  body: z.object({}),
  params: z.object({}),
  query: z.object({
    plantId: z.string().uuid().optional(),
    fromDate: z.string().date().optional(),
    toDate: z.string().date().optional(),
    preset: z.enum(["TODAY", "WEEK", "MONTH"]).optional()
  }).refine((value) => {
    if (value.fromDate && value.toDate) return value.fromDate <= value.toDate;
    return true;
  }, { message: "fromDate cannot be after toDate", path: ["fromDate"] })
});
