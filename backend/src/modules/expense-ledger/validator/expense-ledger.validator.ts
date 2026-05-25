import { z } from "zod";

export const listExpenseLedgerSchema = z.object({
  body: z.object({}),
  params: z.object({}),
  query: z.object({
    expenseId: z.string().uuid().optional(),
    plantId: z.string().uuid().optional(),
    categoryId: z.string().uuid().optional(),
    ledgerType: z.enum(["EXPENSE_CREATED", "EXPENSE_UPDATED", "EXPENSE_CANCELLED"]).optional(),
    dateFrom: z.string().datetime().optional(),
    dateTo: z.string().datetime().optional(),
    search: z.string().trim().min(1).max(120).optional(),
    page: z.coerce.number().int().min(1).optional(),
    pageSize: z.coerce.number().int().min(1).max(200).optional()
  })
});
