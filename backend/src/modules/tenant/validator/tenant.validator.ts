import { z } from "zod";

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