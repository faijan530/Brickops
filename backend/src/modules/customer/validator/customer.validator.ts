import { z } from "zod";
const idParams = z.object({ id: z.string().uuid() });
const mobile = z.string().regex(/^[6-9]\d{9}$/).optional();
const gstin = z.string().regex(/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[A-Z0-9]{3}$/).optional();

export const createCustomerSchema = z.object({
  body: z.object({ name: z.string().min(2), mobile, gstin, address: z.string().max(500).optional(), district: z.string().max(100).optional(), state: z.string().max(100).optional() }),
  params: z.object({}),
  query: z.object({})
});

export const updateCustomerSchema = z.object({
  body: z.object({ name: z.string().min(2).optional(), mobile: mobile.nullable().optional(), gstin: gstin.nullable().optional(), address: z.string().max(500).nullable().optional(), district: z.string().max(100).nullable().optional(), state: z.string().max(100).nullable().optional(), status: z.enum(["ACTIVE", "INACTIVE"]).optional() }),
  params: idParams,
  query: z.object({})
});

export const deleteCustomerSchema = z.object({ body: z.object({}), params: idParams, query: z.object({}) });
