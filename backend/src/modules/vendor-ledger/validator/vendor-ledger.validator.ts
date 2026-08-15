import { z } from "zod";

export const listVendorLedgerSchema = z.object({
  body: z.object({}),
  params: z.object({ vendorId: z.string().uuid() }),
  query: z.object({
    entryType: z.enum(["PURCHASE", "PAYMENT", "ADJUSTMENT", "OPENING_BALANCE", "ADVANCE_APPLIED", "ADVANCE_REVERSAL"]).optional(),
    referenceType: z.enum(["PURCHASE", "ADJUSTMENT", "PRODUCTION", "PAYMENT", "OPENING_BALANCE", "ADVANCE_SETTLEMENT"]).optional(),
    referenceId: z.string().uuid().optional(),
    dateFrom: z.string().datetime().optional(),
    dateTo: z.string().datetime().optional(),
    page: z.coerce.number().int().min(1).optional(),
    pageSize: z.coerce.number().int().min(1).max(200).optional()
  })
});

export const createAdjustmentSchema = z.object({
  body: z.object({
    vendorId: z.string().uuid(),
    direction: z.enum(["DEBIT", "CREDIT"]),
    amount: z.coerce.number().positive(),
    adjustmentDate: z.string().datetime(),
    notes: z.string().max(1000).optional(),
    idempotencyKey: z.string().min(8).max(128).optional()
  }),
  params: z.object({}),
  query: z.object({})
});
