import { z } from "zod";

export const vendorSummaryByVendorSchema = z.object({
  body: z.object({}),
  params: z.object({ vendorId: z.string().uuid() }),
  query: z.object({})
});

export const vendorSummaryListSchema = z.object({
  body: z.object({}),
  params: z.object({}),
  query: z.object({
    page: z.coerce.number().int().min(1).optional(),
    pageSize: z.coerce.number().int().min(1).max(100).optional()
  })
});
