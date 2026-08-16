import { z } from "zod";

const dateOnly = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date must use YYYY-MM-DD format");
const dashboardPeriod = z.enum(["TODAY", "MTD", "YTD", "CUSTOM"]);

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

export const dashboardAnalyticsQuerySchema = z.object({
  body: z.object({}),
  params: z.object({}),
  query: z
    .object({
      plantId: z.string().uuid().optional(),
      period: dashboardPeriod.optional(),
      dateFrom: dateOnly.optional(),
      dateTo: dateOnly.optional()
    })
    .superRefine((query, ctx) => {
      if (query.period === "CUSTOM" && (!query.dateFrom || !query.dateTo)) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["dateFrom"], message: "dateFrom and dateTo are required for CUSTOM period" });
      }
      if (query.period !== "CUSTOM" && (query.dateFrom || query.dateTo)) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["period"], message: "dateFrom/dateTo are only supported with CUSTOM period" });
      }
    })
});
