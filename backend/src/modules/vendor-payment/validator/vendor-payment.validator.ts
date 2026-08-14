import { z } from "zod";

export const createVendorPaymentSchema = z.object({
  body: z.object({
    vendorId: z.string().uuid(),
    amount: z.coerce.number().positive(),
    paymentMethod: z.enum(["CASH", "UPI", "BANK_TRANSFER", "CHEQUE"]),
    paymentDate: z.string().datetime(),
    notes: z.string().max(1000).optional(),
    idempotencyKey: z.string().min(8).max(128).optional(),
    cashierId: z.string().uuid().optional(),
    plantId: z.string().uuid().optional(),
    purpose: z.enum(["AUTO", "ADVANCE"]).optional().default("AUTO")
  }),
  params: z.object({}),
  query: z.object({})
});

export const listVendorPaymentsSchema = z.object({
  body: z.object({}),
  params: z.object({}),
  query: z.object({
    vendorId: z.string().uuid().optional(),
    page: z.coerce.number().int().min(1).optional(),
    pageSize: z.coerce.number().int().min(1).max(200).optional()
  })
});

export const reverseVendorPaymentSchema = z.object({
  body: z.object({
    reason: z.string().min(1, "Reason is required").max(1000)
  }),
  params: z.object({
    id: z.string().uuid()
  }),
  query: z.object({})
});

