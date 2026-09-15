import { z } from "zod";

export const getInvoiceBySaleIdSchema = z.object({
  body: z.object({}),
  params: z.object({ saleId: z.string().uuid() }),
  query: z.object({})
});

export const listInvoicesSchema = z.object({
  body: z.object({}),
  params: z.object({}),
  query: z.object({
    plantId: z.string().uuid().optional(),
    customerName: z.string().trim().min(1).max(120).optional(),
    invoiceType: z.enum(["GST", "NON_GST"]).optional(),
    search: z.string().trim().min(1).max(120).optional(),
    dateFrom: z.string().datetime().optional(),
    dateTo: z.string().datetime().optional(),
    page: z.coerce.number().int().min(1).optional(),
    pageSize: z.coerce.number().int().min(1).max(200).optional()
  })
});

export const getInvoiceProfileSchema = z.object({
  body: z.object({}),
  params: z.object({}),
  query: z.object({ plantId: z.string().uuid() })
});

const optionalText = (max: number) => z.string().trim().max(max).nullish();

export const updateInvoiceProfileSchema = z.object({
  body: z.object({
    plantId: z.string().uuid(),
    businessName: z.string().trim().min(1).max(160),
    legalName: optionalText(160),
    addressLine1: z.string().trim().min(1).max(240),
    addressLine2: optionalText(240),
    city: z.string().trim().min(1).max(120),
    district: optionalText(120),
    state: z.string().trim().min(1).max(120),
    stateCode: z.string().trim().regex(/^\d{2}$/, "State code must be two digits").nullish(),
    postalCode: z.string().trim().regex(/^\d{6}$/, "PIN code must be six digits"),
    phone: z.string().trim().max(24).nullish(),
    email: z.string().trim().email().max(254).nullish(),
    invoiceTerms: z.string().trim().max(500).nullish()
  }),
  params: z.object({}),
  query: z.object({})
});
