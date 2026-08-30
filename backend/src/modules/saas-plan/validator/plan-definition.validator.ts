import { z } from "zod";
import { isLiveFeatureCode } from "../../../core/subscription/plan-registry";

const empty = z.object({});
const reason = z.string().trim().min(3).max(500);
const planId = z.string().uuid();

const canonicalEntitlements = z.record(z.boolean()).superRefine((features, ctx) => {
  for (const featureCode of Object.keys(features)) {
    if (!isLiveFeatureCode(featureCode)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: [featureCode],
        message: "Feature code must be a canonical live feature code"
      });
    }
  }
});

export const planDefinitionReadSchema = z.object({
  body: empty,
  params: z.object({ planId }),
  query: empty
});

export const replacePlanEntitlementsSchema = z.object({
  body: z.object({
    features: canonicalEntitlements,
    reason,
    confirmActiveSubscribers: z.boolean().default(false)
  }),
  params: z.object({ planId }),
  query: empty
});

export const replacePlanQuotasSchema = z.object({
  body: z.object({
    quotas: z.array(z.object({
      quotaCode: z.string().trim().min(1).max(64),
      limitValue: z.number().int().min(0).nullable(),
      enforcementEnabled: z.boolean(),
      publicVisible: z.boolean(),
      sortOrder: z.number().int().min(0).max(100000).optional()
    })).max(50),
    reason,
    confirmActiveSubscribers: z.boolean().default(false)
  }),
  params: z.object({ planId }),
  query: empty
});

export const validatePlanPublishSchema = z.object({
  body: empty,
  params: z.object({ planId }),
  query: empty
});

export const planUsageRuntimeReadSchema = z.object({ body: empty, params: empty, query: empty });

export const updatePlanUsageRuntimeSchema = z.object({
  body: z.object({
    meteringEnabled: z.boolean().optional(),
    periodQuotaEnforcementEnabled: z.boolean().optional(),
    analyticsEnabled: z.boolean().optional(),
    tenantUsagePageEnabled: z.boolean().optional(),
    reason
  }).refine((value) => ["meteringEnabled", "periodQuotaEnforcementEnabled", "analyticsEnabled", "tenantUsagePageEnabled"].some((key) => key in value), {
    message: "At least one runtime flag is required"
  }),
  params: empty,
  query: empty
});
