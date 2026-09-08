import { z } from "zod";

export const createPlantSchema = z.object({
  body: z.object({
    name: z.string().min(2),
    address: z.string().min(5),
    state: z.string().min(2),
    district: z.string().min(2),
    mobile: z.string().regex(/^[6-9]\d{9}$/).optional()
  }),
  params: z.object({}),
  query: z.object({})
});

export const updatePlantSchema = z.object({
  body: z.object({
    name: z.string().min(2).optional(),
    address: z.string().min(5).optional(),
    state: z.string().min(2).optional(),
    district: z.string().min(2).optional(),
    status: z.enum(["ACTIVE", "INACTIVE"]).optional(),
    responsibleUserId: z.string().uuid().nullable().optional()
  }),
  params: z.object({ id: z.string().uuid() }),
  query: z.object({})
});
