import { z } from "zod";

export const productionVarianceReportSchema = z.object({
  body: z.object({}).default({}),
  params: z.object({}),
  query: z.object({
    period: z.enum(["TODAY", "MTD", "YTD", "CUSTOM"]).optional(),
    dateFrom: z.string().optional(),
    dateTo: z.string().optional(),
    plantId: z.string().uuid().optional(),
    brickSizeId: z.string().uuid().optional(),
    machineId: z.string().uuid().optional(),
    shiftId: z.string().uuid().optional(),
    supervisorUserId: z.string().uuid().optional()
  }).strict()
});


export const productionHistoryFilterOptionsSchema = z.object({
  body: z.object({}).default({}),
  params: z.object({}),
  query: z.object({
    plantId: z.string().uuid().optional()
  }).strict()
});
