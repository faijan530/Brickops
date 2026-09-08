import { z } from "zod";

const dateOnly = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date must use YYYY-MM-DD format");

export const activityListQuerySchema = z.object({
  body: z.object({}),
  params: z.object({}),
  query: z
    .object({
      plantId: z.string().uuid().optional(),
      userId: z.string().uuid().optional(),
      category: z
        .enum(["PRODUCTION", "SALES", "PURCHASES", "EXPENSES", "PAYMENTS", "INVENTORY", "LABOUR", "PLANT", "STAFF"])
        .optional(),
      from: dateOnly.optional(),
      to: dateOnly.optional(),
      page: z.coerce.number().int().min(1).optional(),
      pageSize: z.coerce.number().int().min(1).max(100).optional()
    })
    .superRefine((query, ctx) => {
      if (query.from && query.to && query.from > query.to) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["to"], message: "to must be on or after from" });
      }
    })
});
