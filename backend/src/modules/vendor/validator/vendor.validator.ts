import { z } from "zod";
const idParams = z.object({ id: z.string().uuid() });
const mobile = z.string().regex(/^[6-9]\d{9}$/).optional();
const gstin = z.string().regex(/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[A-Z0-9]{3}$/).optional();

export const createVendorSchema = z.object({
  body: z.object({
    name: z.string().min(2),
    mobile,
    gstin,
    address: z.string().max(500).optional(),
    district: z.string().max(120).optional(),
    state: z.string().max(120).optional(),
    notes: z.string().max(1000).optional(),
    openingBalance: z.object({
      amount: z.coerce.number().min(0),
      balanceType: z.enum(["WE_OWE", "ADVANCE"]),
      asOfDate: z.string().optional(),
      remarks: z.string().max(1000).optional()
    }).optional()
  }),
  params: z.object({}),
  query: z.object({})
});

export const updateVendorSchema = z.object({
  body: z.object({
    name: z.string().min(2).optional(),
    mobile: mobile.nullable().optional(),
    gstin: gstin.nullable().optional(),
    address: z.string().max(500).nullable().optional(),
    district: z.string().max(120).nullable().optional(),
    state: z.string().max(120).nullable().optional(),
    notes: z.string().max(1000).nullable().optional(),
    status: z.enum(["ACTIVE", "INACTIVE"]).optional()
  }),
  params: idParams,
  query: z.object({})
});

export const deleteVendorSchema = z.object({ body: z.object({}), params: idParams, query: z.object({}) });

export const listVendorsSchema = z.object({
  body: z.object({}),
  params: z.object({}),
  query: z.object({
    search: z.string().optional(),
    status: z.enum(["ACTIVE", "INACTIVE", "ALL"]).optional(),
    page: z.coerce.number().int().min(1).optional(),
    pageSize: z.coerce.number().int().min(1).max(100).optional()
  })
});
