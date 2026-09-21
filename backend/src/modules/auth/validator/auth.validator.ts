import { z } from "zod";

export const indianMobileSchema = z
  .string()
  .regex(/^[6-9]\d{9}$/, "Mobile number must be a valid 10-digit Indian number");

const gstinSchema = z.string().regex(/^[0-9A-Z]{15}$/, "Invalid GSTIN format");
const planCodeSchema = z.string().trim().regex(/^[A-Za-z0-9_-]{2,40}$/).transform((value) => value.toUpperCase());
const passwordSchema = z.string().min(8).max(128);

export const registerSchema = z.object({
  body: z.object({
    businessName: z.string().min(2),
    ownerName: z.string().min(2),
    mobile: indianMobileSchema,
    password: passwordSchema,
    email: z.string().email().optional(),
    gstin: gstinSchema.optional().nullable(),
    businessType: z.string().min(2).optional(),
    planCode: planCodeSchema,
    billingCycle: z.enum(["MONTHLY", "YEARLY"])
  }),
  params: z.object({}),
  query: z.object({})
});

export const loginSchema = z.object({
  body: z.object({
    identifier: z.string().min(3),
    password: z.string().min(8),
    activePlantId: z.string().uuid().optional()
  }),
  params: z.object({}),
  query: z.object({})
});

export const forgotPasswordSchema = z.object({
  body: z.object({ mobile: indianMobileSchema }),
  params: z.object({}),
  query: z.object({})
});

export const resetPasswordSchema = z.object({
  body: z.object({
    mobile: indianMobileSchema,
    code: z.string().trim().min(4).max(32).regex(/^[A-Za-z0-9-]+$/, "Invalid recovery code format"),
    newPassword: passwordSchema
  }),
  params: z.object({}),
  query: z.object({})
});

export const refreshSchema = z.object({
  body: z.object({ refreshToken: z.string().min(20) }),
  params: z.object({}),
  query: z.object({})
});

export const logoutSchema = z.object({
  body: z.object({ sessionId: z.string().uuid().optional() }).default({}),
  params: z.object({}),
  query: z.object({})
});

export const sessionIdParamSchema = z.object({
  body: z.object({}).default({}),
  params: z.object({ id: z.string().uuid() }),
  query: z.object({})
});

export const emptyAuthRequestSchema = z.object({
  body: z.object({}).default({}),
  params: z.object({}),
  query: z.object({})
});


export const setActivePlantSchema = z.object({
  body: z.object({
    activePlantId: z.string().uuid()
  }).strict(),
  params: z.object({}),
  query: z.object({})
});
