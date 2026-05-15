import { z } from "zod";

const canonicalDamageReasons = ["DRYING_DAMAGE", "RAIN_DAMAGE", "PRODUCTION_DEFECT", "TRANSPORT_DAMAGE", "OTHER"] as const;
const legacyDamageReasons = ["HANDLING_DAMAGE", "WEATHER_DAMAGE", "QUALITY_REJECT"] as const;

export const createDamageEntrySchema = z.object({
  body: z.object({
    plantId: z.string().uuid(),
    brickSizeId: z.string().uuid(),
    quantity: z.number().positive(),
    reason: z.enum([...canonicalDamageReasons, ...legacyDamageReasons]),
    notes: z.string().optional(),
    idempotencyKey: z.string().min(1)
  }),
  params: z.object({}),
  query: z.object({})
});
