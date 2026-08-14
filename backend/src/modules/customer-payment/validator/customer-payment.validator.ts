import { z } from "zod";

export const createCustomerPaymentSchema = z.object({
  body: z.object({
    customerId: z.string().uuid(),
    amount: z.coerce.number().positive(),
    paymentMethod: z.enum(["CASH", "UPI", "BANK_TRANSFER", "CHEQUE"]),
    paymentDate: z.string().datetime(),
    notes: z.string().max(1000).optional(),
    idempotencyKey: z.string().min(8).max(128).optional(),
    cashierId: z.string().uuid().optional(),
    purpose: z.enum(["AUTO", "ADVANCE"]).optional().default("AUTO")
  }),
  params: z.object({}),
  query: z.object({})
});

export const reverseCustomerPaymentSchema = z.object({
  body: z.object({
    customerId: z.string().uuid(),
    reason: z.string().trim().min(1).max(1000)
  }),
  params: z.object({
    paymentId: z.string().uuid()
  }),
  query: z.object({})
});

export const listCustomerPaymentsSchema = z.object({
  body: z.object({}),
  params: z.object({}),
  query: z.object({
    customerId: z.string().uuid().optional(),
    paymentMethod: z.enum(["CASH", "UPI", "BANK_TRANSFER", "CHEQUE"]).optional(),
    dateFrom: z.string().datetime().optional(),
    dateTo: z.string().datetime().optional(),
    search: z.string().min(1).max(100).optional(),
    page: z.coerce.number().int().min(1).optional(),
    pageSize: z.coerce.number().int().min(1).max(200).optional()
  })
});
