import { z } from "zod";
const idParams = z.object({ id: z.string().uuid() });
const idem = z.string().min(8).max(128).optional();
const mobile = z.string().regex(/^[6-9]\d{9}$/).optional();
const gstin = z.string().regex(/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[A-Z0-9]{3}$/).optional();

export const createCustomerSchema = z.object({
  body: z.object({
    name: z.string().min(2).max(140),
    mobile,
    gstin,
    address: z.string().max(500).optional(),
    district: z.string().max(100).optional(),
    state: z.string().max(100).optional(),
    deliveryNotes: z.string().max(500).optional(),
    transportNotes: z.string().max(500).optional(),
    creditLimit: z.coerce.number().min(0).max(9999999999.99).optional(),
    notes: z.string().max(1000).optional(),
    idempotencyKey: idem,
    openingBalance: z.object({
      amount: z.coerce.number().min(0),
      balanceType: z.enum(["CUSTOMER_OWES", "ADVANCE"]),
      asOfDate: z.string().optional(),
      remarks: z.string().max(1000).optional()
    }).optional()
  }),
  params: z.object({}),
  query: z.object({})
});

export const updateCustomerSchema = z.object({
  body: z.object({
    name: z.string().min(2).max(140).optional(),
    mobile: mobile.nullable().optional(),
    gstin: gstin.nullable().optional(),
    address: z.string().max(500).nullable().optional(),
    district: z.string().max(100).nullable().optional(),
    state: z.string().max(100).nullable().optional(),
    deliveryNotes: z.string().max(500).nullable().optional(),
    transportNotes: z.string().max(500).nullable().optional(),
    creditLimit: z.coerce.number().min(0).max(9999999999.99).nullable().optional(),
    notes: z.string().max(1000).nullable().optional(),
    status: z.enum(["ACTIVE", "INACTIVE"]).optional(),
    idempotencyKey: idem
  }),
  params: idParams,
  query: z.object({})
});

export const listCustomerSchema = z.object({
  body: z.object({}),
  params: z.object({}),
  query: z.object({
    search: z.string().max(100).optional(),
    status: z.enum(["ACTIVE", "INACTIVE", "ALL"]).optional(),
    page: z.coerce.number().int().min(1).optional(),
    pageSize: z.coerce.number().int().min(1).max(200).optional()
  })
});

export const deleteCustomerSchema = z.object({ body: z.object({}), params: idParams, query: z.object({}) });
export const getCustomerByIdSchema = z.object({ body: z.object({}), params: idParams, query: z.object({}) });
