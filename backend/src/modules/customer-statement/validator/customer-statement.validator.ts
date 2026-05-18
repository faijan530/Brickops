import { z } from "zod";

export const getCustomerStatementSchema = z.object({
  body: z.object({}),
  params: z.object({ customerId: z.string().uuid() }),
  query: z.object({
    dateFrom: z.string().datetime().optional(),
    dateTo: z.string().datetime().optional(),
    page: z.coerce.number().int().min(1).optional(),
    pageSize: z.coerce.number().int().min(1).max(200).optional()
  })
});
