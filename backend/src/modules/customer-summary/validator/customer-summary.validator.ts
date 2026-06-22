import { z } from "zod";

export const getCustomerSummarySchema = z.object({
  body: z.object({}),
  params: z.object({ customerId: z.string().uuid() }),
  query: z.object({})
});

export const listCustomerOutstandingSchema = z.object({
  body: z.object({}),
  params: z.object({}),
  query: z
    .object({
      page: z.coerce.number().int().min(1).optional(),
      pageSize: z.coerce.number().int().min(1).max(200).optional(),
      search: z.string().min(1).max(100).optional(),
      state: z.string().min(1).max(100).optional(),
      district: z.string().min(1).max(100).optional(),
      minOutstanding: z.coerce.number().min(0).optional(),
      maxOutstanding: z.coerce.number().min(0).optional(),
      overdueOnly: z.coerce.boolean().optional(),
      overdueDays: z.coerce.number().int().min(1).max(365).optional(),
      salesDateFrom: z.string().datetime().optional(),
      salesDateTo: z.string().datetime().optional(),
      paymentStatus: z.enum(["DUE", "PAID"]).optional()
    })
    .refine((value) => !value.salesDateFrom || !value.salesDateTo || value.salesDateFrom <= value.salesDateTo, {
      message: "salesDateFrom cannot be after salesDateTo",
      path: ["salesDateFrom"]
    })
});

export const reconcileCustomerSummarySchema = z.object({
  body: z.object({}),
  params: z.object({ customerId: z.string().uuid() }),
  query: z.object({})
});
