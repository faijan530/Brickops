import { z } from "zod";

const phoneSchema = z.string().min(10).max(15);

export const registerSchema = z.object({
  body: z.object({
    tenant: z.object({
      name: z.string().min(2),
      businessType: z.string().min(2),
      gstin: z.string().optional(),
      mobile: phoneSchema,
      email: z.string().email()
    }),
    owner: z.object({
      fullName: z.string().min(2),
      mobile: phoneSchema,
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

export const loginSchema = z.object({
  body: z.object({
    identifier: z.string().min(3),
    password: z.string().min(8),
    activePlantId: z.string().uuid().optional()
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
  body: z.object({ sessionId: z.string().uuid() }),
  params: z.object({}),
  query: z.object({})
});