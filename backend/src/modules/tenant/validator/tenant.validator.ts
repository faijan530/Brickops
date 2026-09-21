import { z } from "zod";
import {
  isSupportedTenantLocale,
  isSupportedTenantTimezone
} from "../service/tenant-profile.policy";
import { MAX_TENANT_LOGO_BASE64_CHARS } from "../service/tenant-logo.policy";

const gstinSchema = z
  .string()
  .trim()
  .transform((value) => value.toUpperCase())
  .refine((value) => /^[0-9A-Z]{15}$/.test(value), "Invalid GSTIN format");

const tenantNameSchema = z.string().trim().min(2).max(160);
const nullableLegalNameSchema = z.string().trim().min(2).max(160).nullable();
const nullableAddressSchema = z.string().trim().min(5).max(300).nullable();
const nullableLocationSchema = z.string().trim().min(2).max(100).nullable();
const nullablePincodeSchema = z.string().trim().regex(/^\d{6}$/, "Pincode must be a valid 6-digit PIN code").nullable();
const nullableMobileSchema = z.string().trim().regex(/^[6-9]\d{9}$/, "Mobile number must be a valid 10-digit Indian number").nullable();
const nullableEmailSchema = z.string().trim().email().max(254).transform((value) => value.toLowerCase()).nullable();

export const createTenantSchema = z.object({
  body: z.object({
    tenant: z.object({
      name: z.string().min(2),
      businessType: z.string().min(2),
      gstin: z.string().optional(),
      mobile: z.string().min(10).max(15),
      email: z.string().email()
    }),
    owner: z.object({
      fullName: z.string().min(2),
      mobile: z.string().min(10).max(15),
      email: z.string().email(),
      password: z.string().min(8)
    }),
    plant: z.object({
      name: z.string().min(2),
      address: z.string().min(5),
      state: z.string().min(2),
      district: z.string().min(2)
    })
  }),
  params: z.object({}),
  query: z.object({})
});

export const getTenantProfileSchema = z.object({
  body: z.object({}).default({}),
  params: z.object({}),
  query: z.object({})
});

export const updateTenantProfileSchema = z.object({
  body: z.object({
    businessName: tenantNameSchema.optional(),
    legalName: nullableLegalNameSchema.optional(),
    address: nullableAddressSchema.optional(),
    state: nullableLocationSchema.optional(),
    district: nullableLocationSchema.optional(),
    pincode: nullablePincodeSchema.optional(),
    mobile: nullableMobileSchema.optional(),
    email: nullableEmailSchema.optional(),
    gstin: gstinSchema.nullable().optional(),
    defaultTimezone: z
      .string()
      .trim()
      .refine(isSupportedTenantTimezone, "Unsupported timezone")
      .optional(),
    defaultLocale: z
      .string()
      .trim()
      .refine(isSupportedTenantLocale, "Unsupported locale")
      .optional()
  })
    .strict()
    .refine((value) => Object.keys(value).length > 0, "At least one profile field is required"),
  params: z.object({}),
  query: z.object({})
});

export const tenantLogoRequestSchema = z.object({
  body: z.object({
    mimeType: z.enum(["image/png", "image/jpeg"]),
    dataBase64: z.string().trim().min(4).max(MAX_TENANT_LOGO_BASE64_CHARS)
  }).strict(),
  params: z.object({}),
  query: z.object({})
});
