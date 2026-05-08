import { z } from "zod";

export const createPlantSchema = z.object({
  body: z.object({
    name: z.string().min(2),
    address: z.string().min(5),
    state: z.string().min(2),
    district: z.string().min(2)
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
    isActive: z.boolean().optional()
  }),
  params: z.object({ id: z.string().uuid() }),
  query: z.object({})
});