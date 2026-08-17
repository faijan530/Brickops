import { z } from "zod";
const empty = z.object({});
export const platformDashboardSchema = z.object({ body: empty, params: empty, query: empty });
export const listPlatformTenantsSchema = z.object({ body: empty, params: empty, query: z.object({ page: z.coerce.number().int().min(1).optional(), pageSize: z.coerce.number().int().min(1).max(200).optional(), search: z.string().trim().max(100).optional(), status: z.enum(["ACTIVE", "INACTIVE"]).optional(), subscriptionStatus: z.enum(["TRIAL", "ACTIVE", "PAST_DUE", "GRACE", "SUSPENDED", "EXPIRED", "CANCELLED"]).optional(), planId: z.string().uuid().optional() }) });
export const platformTenantDetailSchema = z.object({ body: empty, params: z.object({ tenantId: z.string().uuid() }), query: empty });
