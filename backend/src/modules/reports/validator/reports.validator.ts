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

export const reportEntityQuerySchema = z.object({
  body: z.object({}),
  params: z.object({}),
  query: z.object({
    plantId: z.string().uuid().optional(),
    page: z.coerce.number().int().min(1).optional(),
    pageSize: z.coerce.number().int().min(1).max(200).optional()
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
  query: z
    .object({
      reportType: z.enum([
        "production",
        "inventory",
        "sales",
        "financial",
        "expenses",
        "customers",
        "vendors",
        "labour",
        "cashiers",
        "purchases",
        "collections",
        "vendor-payments"
      ]),
      plantId: z.string().uuid().optional(),
      dateFrom: z.string().datetime().optional(),
      dateTo: z.string().datetime().optional()
    })
    .superRefine((value, ctx) => {
      const flowReports = new Set(["production", "sales", "expenses", "labour", "cashiers", "purchases", "collections", "vendor-payments"]);
      if (flowReports.has(value.reportType) && (!value.dateFrom || !value.dateTo)) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["dateFrom"], message: "dateFrom and dateTo are required for this report" });
      }
      if (value.dateFrom && value.dateTo && value.dateFrom > value.dateTo) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["dateFrom"], message: "dateFrom cannot be after dateTo" });
      }
    })
});
