import { z } from "zod";

export const listCustomerLedgerSchema = z.object({
  body: z.object({}),
  params: z.object({ customerId: z.string().uuid() }),
  query: z.object({
    page: z.coerce.number().int().min(1).optional(),
    pageSize: z.coerce.number().int().min(1).max(200).optional(),
    entryType: z.enum(["SALE", "PAYMENT", "ADJUSTMENT"]).optional(),
    referenceType: z.enum(["SALE", "ADJUSTMENT", "PAYMENT"]).optional(),
    referenceId: z.string().uuid().optional(),
    dateFrom: z.string().datetime().optional(),
    dateTo: z.string().datetime().optional(),
    search: z.string().min(1).max(100).optional()
  })
});

export const getCustomerLedgerDetailSchema = z.object({
  body: z.object({}),
  params: z.object({ customerId: z.string().uuid(), ledgerId: z.string().uuid() }),
  query: z.object({})
});

export const createCustomerAdjustmentSchema = z.object({
  body: z.object({
    customerId: z.string().uuid(),
    direction: z.enum(["DEBIT", "CREDIT"]),
    amount: z.coerce.number().positive(),
    adjustmentDate: z.string().datetime(),
    notes: z.string().max(1000).optional(),
    idempotencyKey: z.string().min(8).max(128).optional()
  }),
  params: z.object({}),
  query: z.object({})
});

export const createCustomerSaleSchema = z.object({
  body: z.object({
    customerId: z.string().uuid(),
    totalAmount: z.coerce.number().positive(),
    receivedAmount: z.coerce.number().min(0),
    paymentMethod: z.enum(["CASH", "UPI", "BANK_TRANSFER", "CHEQUE"]).optional(),
    saleDate: z.string().datetime(),
    notes: z.string().max(1000).optional(),
    idempotencyKey: z.string().min(8).max(128)
  }),
  params: z.object({}),
  query: z.object({})
});
