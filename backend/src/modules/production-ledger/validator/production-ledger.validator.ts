import { z } from "zod";

export const listProductionLedgerSchema = z.object({
  body: z.object({}),
  params: z.object({}),
  query: z.object({
    plantId: z.string().uuid().optional(),
    brickSizeId: z.string().uuid().optional(),
    ledgerType: z.enum(["PRODUCTION_IN", "DAMAGE_OUT", "ADJUSTMENT"]).optional(),
    search: z.string().trim().min(1).max(120).optional(),
    page: z.coerce.number().int().positive().optional(),
    pageSize: z.coerce.number().int().min(1).max(200).optional()
  })
});

export const createProductionLedgerAdjustmentSchema = z.object({
  body: z.object({
    plantId: z.string().uuid(),
    brickSizeId: z.string().uuid(),
    adjustmentType: z.enum(["INCREMENT", "DECREMENT"]),
    quantity: z.number().positive(),
    reason: z.string().min(1),
    notes: z.string().optional(),
    idempotencyKey: z.string().min(1)
  }),
  params: z.object({}),
  query: z.object({})
});
