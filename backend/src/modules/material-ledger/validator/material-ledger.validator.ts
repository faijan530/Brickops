import { z } from "zod";

export const listMaterialLedgerSchema = z.object({
  body: z.object({}),
  params: z.object({}),
  query: z.object({
    plantId: z.string().uuid().optional(),
    materialId: z.string().uuid().optional(),
    ledgerType: z.enum([
      "PURCHASE_IN",
      "PRODUCTION_OUT",
      "ADJUSTMENT",
      "DAMAGE",
      "MATERIAL_SALE_OUT",
      "MATERIAL_SALE_REVERSAL_IN"
    ]).optional(),
    page: z.coerce.number().int().min(1).optional(),
    pageSize: z.coerce.number().int().min(1).max(200).optional()
  })
});
