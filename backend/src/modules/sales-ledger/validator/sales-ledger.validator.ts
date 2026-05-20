import { z } from "zod";

export const listSalesLedgerSchema = z.object({
  body: z.object({}),
  params: z.object({ saleId: z.string().uuid() }),
  query: z.object({
    page: z.coerce.number().int().min(1).optional(),
    pageSize: z.coerce.number().int().min(1).max(200).optional(),
    ledgerType: z.enum(["SALE_CREATED", "STOCK_DEDUCTED", "INVOICE_GENERATED", "SALE_CANCELLED", "STATUS_CHANGED"]).optional(),
    actorId: z.string().uuid().optional(),
    dateFrom: z.string().datetime().optional(),
    dateTo: z.string().datetime().optional(),
    search: z.string().trim().min(1).max(120).optional()
  })
});
