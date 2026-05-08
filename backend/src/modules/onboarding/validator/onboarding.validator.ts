import { z } from "zod";

const mobileSchema = z.string().regex(/^[6-9]\d{9}$/, "Plant mobile must be valid Indian mobile").optional();

export const createPlantOnboardingSchema = z.object({
  body: z.object({
    plantName: z.string().min(2),
    address: z.string().min(5),
    state: z.string().min(2),
    district: z.string().min(2),
    mobile: mobileSchema
  }),
  params: z.object({}),
  query: z.object({})
});

export const onboardingDefaultsSchema = z.object({
  body: z.object({
    useDefaultBrickSizes: z.boolean().default(true),
    useDefaultUnits: z.boolean().default(true),
    useDefaultMaterialTypes: z.boolean().default(true),
    useDefaultExpenseCategories: z.boolean().default(true)
  }),
  params: z.object({}),
  query: z.object({})
});