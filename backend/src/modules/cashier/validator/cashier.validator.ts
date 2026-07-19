import { z } from "zod";

export const createCashierSchema = z.object({
  body: z.object({
    userId: z.string().uuid(),
    plantId: z.string().uuid(),
    openingBalance: z.coerce.number().min(0, "Opening balance cannot be negative"),
    isActive: z.boolean().optional()
  }),
  params: z.object({}),
  query: z.object({})
});

export const updateCashierSchema = z.object({
  body: z.object({
    isActive: z.boolean().optional()
  }),
  params: z.object({
    id: z.string().uuid()
  }),
  query: z.object({})
});

export const getCashierLedgerSchema = z.object({
  body: z.object({}),
  params: z.object({
    id: z.string().uuid()
  }),
  query: z.object({
    transactionType: z.enum([
      "OPENING_BALANCE",
      "CUSTOMER_PAYMENT",
      "CUSTOMER_PAYMENT_REVERSAL",
      "EXPENSE",
      "EXPENSE_REVERSAL",
      "MANUAL_CREDIT",
      "MANUAL_DEBIT"
    ]).optional(),
    dateFrom: z.string().datetime().optional(),
    dateTo: z.string().datetime().optional(),
    search: z.string().min(1).max(100).optional(),
    page: z.coerce.number().int().min(1).optional(),
    pageSize: z.coerce.number().int().min(1).max(200).optional()
  })
});

export const createCashierHandoverSchema = z.object({
  body: z.object({
    cashierId: z.string().uuid(),
    amount: z.coerce.number().positive("Handover amount must be greater than zero"),
    handoverDate: z.string().datetime(),
    remarks: z.string().trim().max(1000).optional(),
    receivedByUserId: z.string().uuid()
  }),
  params: z.object({}),
  query: z.object({})
});
