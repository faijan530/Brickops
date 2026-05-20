import { z } from "zod";

export const getInvoiceBySaleIdSchema = z.object({
  body: z.object({}),
  params: z.object({ saleId: z.string().uuid() }),
  query: z.object({})
});

export const listInvoicesSchema = z.object({
  body: z.object({}),
  params: z.object({}),
  query: z.object({
    plantId: z.string().uuid().optional(),
    customerName: z.string().trim().min(1).max(120).optional(),
    invoiceType: z.enum(["GST", "NON_GST"]).optional(),
    search: z.string().trim().min(1).max(120).optional(),
    dateFrom: z.string().datetime().optional(),
    dateTo: z.string().datetime().optional(),
    page: z.coerce.number().int().min(1).optional(),
    pageSize: z.coerce.number().int().min(1).max(200).optional()
  })
});
