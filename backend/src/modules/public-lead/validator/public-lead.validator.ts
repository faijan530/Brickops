import { z } from "zod";

const empty = z.object({});
const optionalText = (max: number) => z.string().trim().max(max).optional();

export const publicLeadSchema = z.object({
  body: z.object({
    name: z.string().trim().min(2).max(120),
    mobile: z.string().trim().regex(/^[6-9]\d{9}$/, "Enter a valid 10-digit Indian mobile number"),
    businessName: optionalText(160),
    cityDistrict: optionalText(120),
    state: optionalText(120),
    numberOfPlants: z.number().int().min(1).max(100).optional(),
    message: optionalText(1000),
    intent: optionalText(80),
    utmSource: optionalText(120),
    utmMedium: optionalText(120),
    utmCampaign: optionalText(160),
    consent: z.literal(true)
  }).strict(),
  params: empty,
  query: empty
});

export type PublicLeadInput = z.infer<typeof publicLeadSchema>["body"];
