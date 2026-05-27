import { z } from "zod";

const baseReportQuery = z.object({
  plantId: z.string().uuid().optional(),
  dateFrom: z.string().datetime(),
  dateTo: z.string().datetime(),
  page: z.coerce.number().int().min(1).optional(),
  pageSize: z.coerce.number().int().min(1).max(200).optional()
});

export const reportQuerySchema = z.object({
  body: z.object({}),
  params: z.object({}),
  query: baseReportQuery.refine((value) => value.dateFrom <= value.dateTo, {
    message: "dateFrom cannot be after dateTo",
    path: ["dateFrom"]
  })
});

export const reportInventoryQuerySchema = z.object({
  body: z.object({}),
  params: z.object({}),
  query: z.object({
    plantId: z.string().uuid().optional(),
    dateFrom: z.string().datetime().optional(),
    dateTo: z.string().datetime().optional(),
    page: z.coerce.number().int().min(1).optional(),
    pageSize: z.coerce.number().int().min(1).max(200).optional()
  })
});

export const reportExportQuerySchema = z.object({
  body: z.object({}),
  params: z.object({}),
  query: z.object({
    reportType: z.enum(["production", "inventory", "sales", "financial", "expenses"]),
    plantId: z.string().uuid().optional(),
    dateFrom: z.string().datetime().optional(),
    dateTo: z.string().datetime().optional()
  })
});
