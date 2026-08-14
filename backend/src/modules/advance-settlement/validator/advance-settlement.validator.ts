import { z } from "zod";

export const listAdvanceSettlementsSchema = z.object({
  body: z.object({}),
  params: z.object({}),
  query: z.object({
    vendorId: z.string().uuid().optional(),
    customerId: z.string().uuid().optional(),
    status: z.enum(["ACTIVE", "REVERSED"]).optional(),
    page: z.coerce.number().int().min(1).optional(),
    pageSize: z.coerce.number().int().min(1).max(200).optional()
  })
});

export const getAdvanceSettlementByIdSchema = z.object({
  body: z.object({}),
  params: z.object({ id: z.string().uuid() }),
  query: z.object({})
});

export const reverseAdvanceSettlementSchema = z.object({
  body: z.object({
    reason: z.string().trim().min(1, "Reason is required").max(1000)
  }),
  params: z.object({ id: z.string().uuid() }),
  query: z.object({})
});
