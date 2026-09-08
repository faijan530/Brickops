import { z } from "zod";

const plantName = z.string().trim().min(2).max(120);
const plantAddress = z.string().trim().min(5).max(200);
const plantLocation = z.string().trim().min(2).max(80);
const plantMobile = z.string().trim().regex(/^[6-9]\d{9}$/);

export const createPlantSchema = z.object({
  body: z.object({
    name: plantName,
    address: plantAddress,
    state: plantLocation,
    district: plantLocation,
    mobile: plantMobile.optional()
  }),
  params: z.object({}),
  query: z.object({})
});

export const updatePlantSchema = z.object({
  body: z.object({
    name: plantName.optional(),
    address: plantAddress.optional(),
    state: plantLocation.optional(),
    district: plantLocation.optional(),
    status: z.enum(["ACTIVE", "INACTIVE"]).optional(),
    responsibleUserId: z.string().uuid().nullable().optional()
  }),
  params: z.object({ id: z.string().uuid() }),
  query: z.object({})
});
