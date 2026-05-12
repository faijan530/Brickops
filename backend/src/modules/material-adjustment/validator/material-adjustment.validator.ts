import { z } from "zod";
export const createMaterialAdjustmentSchema = z.object({ body: z.object({ plantId: z.string().uuid(), materialId: z.string().uuid(), adjustmentType: z.enum(["INCREMENT", "DECREMENT"]), quantity: z.coerce.number().positive(), reason: z.string().min(2).max(240), notes: z.string().max(1000).optional(), idempotencyKey: z.string().min(8).max(128).optional() }), params: z.object({}), query: z.object({}) });

