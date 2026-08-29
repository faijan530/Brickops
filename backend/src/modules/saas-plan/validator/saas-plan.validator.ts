import { z } from "zod";
import { isLiveFeatureCode } from "../../../core/subscription/plan-registry";

const empty = z.object({});
const features = z.record(z.boolean()).superRefine((value, ctx) => {
  for (const key of Object.keys(value)) {
    if (!isLiveFeatureCode(key)) ctx.addIssue({ code: z.ZodIssueCode.custom, message: `Unknown or non-live plan feature code: ${key}` });
  }
});
const publicFeatureLabels = z.array(z.string().trim().min(1).max(120)).max(12);
const catalogFields = {
  name: z.string().trim().min(2).max(100),
  trialDays: z.coerce.number().int().min(0).max(365),
  maxPlants: z.coerce.number().int().positive().max(10000).nullable().optional(),
  maxUsers: z.coerce.number().int().positive().max(100000).nullable().optional(),
  features,
  isPublic: z.boolean(),
  sortOrder: z.coerce.number().int().min(0).max(100000)
};
const commercialFields = {
  billingCycle: z.enum(["MONTHLY", "YEARLY", "CUSTOM"]),
  price: z.coerce.number().min(0).max(100000000),
  currency: z.string().regex(/^[A-Za-z]{3}$/)
};

export const listSaasPlansSchema = z.object({ body: empty, params: empty, query: z.object({ status: z.enum(["ACTIVE", "INACTIVE"]).optional(), isPublic: z.enum(["true", "false"]).transform((v) => v === "true").optional() }) });
export const createSaasPlanSchema = z.object({ body: z.object({ code: z.string().trim().regex(/^[A-Za-z0-9_-]{2,40}$/), ...catalogFields, ...commercialFields, reason: z.string().trim().min(3).max(500).optional() }), params: empty, query: empty });
export const updateSaasPlanSchema = z.object({ body: z.object({ ...catalogFields, reason: z.string().trim().min(3).max(500).optional() }).partial().refine((v) => Object.keys(v).some((key) => key !== "reason"), "At least one plan field is required"), params: z.object({ planId: z.string().uuid() }), query: empty });
export const getSaasPlanPublicFeaturesSchema = z.object({ body: empty, params: z.object({ planId: z.string().uuid() }), query: empty });
export const setSaasPlanPublicFeaturesSchema = z.object({ body: z.object({ features: publicFeatureLabels, reason: z.string().trim().min(3).max(500) }), params: z.object({ planId: z.string().uuid() }), query: empty });
export const createSaasPriceVersionSchema = z.object({ body: z.object({ billingCycle: z.enum(["MONTHLY", "YEARLY", "CUSTOM"]), amount: z.coerce.number().min(0).max(100000000), currency: z.string().regex(/^[A-Za-z]{3}$/), reason: z.string().trim().min(3).max(500) }), params: z.object({ planId: z.string().uuid() }), query: empty });
export const planStatusSchema = z.object({ body: z.object({ reason: z.string().trim().min(3).max(500) }), params: z.object({ planId: z.string().uuid() }), query: empty });
export const deleteSaasPlanSchema = z.object({ body: z.object({ reason: z.string().trim().min(3).max(500) }), params: z.object({ planId: z.string().uuid() }), query: empty });
