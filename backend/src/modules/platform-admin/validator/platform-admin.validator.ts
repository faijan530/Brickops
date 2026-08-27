import { z } from "zod";

const empty = z.object({});
const publicLeadStatus = z.enum(["NEW", "CONTACTED", "QUALIFIED", "CONVERTED", "CLOSED"]);
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const tenantIdParams = z.object({ tenantId: z.string().uuid() });
const lifecycleReason = z.string().trim().min(3).max(500);

export const platformDashboardSchema = z.object({ body: empty, params: empty, query: empty });

export const listPlatformTenantsSchema = z.object({
  body: empty,
  params: empty,
  query: z.object({
    page: z.coerce.number().int().min(1).optional(),
    pageSize: z.coerce.number().int().min(1).max(200).optional(),
    search: z.string().trim().max(100).optional(),
    status: z.enum(["ACTIVE", "INACTIVE"]).optional(),
    subscriptionStatus: z.enum(["TRIAL", "ACTIVE", "PAST_DUE", "GRACE", "SUSPENDED", "EXPIRED", "CANCELLED"]).optional(),
    planId: z.string().uuid().optional()
  })
});

export const platformTenantDetailSchema = z.object({ body: empty, params: tenantIdParams, query: empty });
export const platformTenantLifecycleSchema = z.object({ body: empty, params: tenantIdParams, query: empty });
export const platformTenantBusinessResetPreviewSchema = z.object({ body: empty, params: tenantIdParams, query: empty });

export const platformTenantLifecycleReasonSchema = z.object({
  body: z.object({ reason: lifecycleReason }), params: tenantIdParams, query: empty
});

export const platformTenantDeletionSchema = z.object({
  body: z.object({ reason: lifecycleReason, confirmBusinessName: z.string().trim().min(1).max(250) }),
  params: tenantIdParams,
  query: empty
});

export const platformTenantBusinessResetSchema = z.object({
  body: z.object({
    reason: lifecycleReason,
    confirmBusinessName: z.string().trim().min(1).max(250),
    confirmationText: z.literal("RESET"),
    idempotencyKey: z.string().uuid()
  }),
  params: tenantIdParams,
  query: empty
});

export const listPlatformLeadsSchema = z.object({
  body: empty,
  params: empty,
  query: z.object({
    page: z.coerce.number().int().min(1).optional(),
    pageSize: z.coerce.number().int().min(1).max(200).optional(),
    search: z.string().trim().max(120).optional(),
    status: publicLeadStatus.optional(),
    sourcePage: z.string().trim().max(160).optional(),
    dateFrom: isoDate.optional(),
    dateTo: isoDate.optional()
  }).refine((value) => !value.dateFrom || !value.dateTo || value.dateFrom <= value.dateTo, {
    message: "From date cannot be after To date", path: ["dateFrom"]
  })
});

export const updatePlatformLeadStatusSchema = z.object({
  body: z.object({ status: publicLeadStatus, reason: z.string().trim().min(3).max(500).optional() }),
  params: z.object({ leadId: z.string().uuid() }),
  query: empty
});
