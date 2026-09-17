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

export const addCashierFundsSchema = z.object({
  body: z.object({
    sourceType: z.enum([
      "OWNER_CONTRIBUTION",
      "LOAN_RECEIVED",
      "ACCOUNT_TRANSFER",
      "OTHER_RECEIPT"
    ]),
    sourceName: z.string().trim().min(2, "Source is required").max(160),
    amount: z.coerce
      .number()
      .finite()
      .positive("Amount must be greater than zero")
      .max(999999999999.99, "Amount exceeds the supported limit")
      .refine((value) => Number(value.toFixed(2)) === value, {
        message: "Amount can have at most two decimal places"
      }),
    transactionDate: z.string().datetime(),
    referenceNumber: z.string().trim().max(100).optional(),
    remarks: z.string().trim().max(1000).optional(),
    idempotencyKey: z.string().uuid("A valid idempotency key is required")
  }).superRefine((body, ctx) => {
    if (body.sourceType === "OTHER_RECEIPT" && !body.remarks?.trim()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["remarks"],
        message: "Remarks are required for Other Source"
      });
    }
  }),
  params: z.object({
    id: z.string().uuid()
  }),
  query: z.object({})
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