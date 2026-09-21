import { z } from "zod";
import { isSupportedTenantTimezone } from "../../tenant/service/tenant-profile.policy";

const plantName = z.string().trim().min(2).max(120);
const plantAddress = z.string().trim().min(5).max(200);
const plantLocation = z.string().trim().min(2).max(80);
const plantMobile = z.string().trim().regex(/^[6-9]\d{9}$/);
const latitude = z.number().finite().min(-90).max(90);
const longitude = z.number().finite().min(-180).max(180);
const plantTimezone = z
  .string()
  .trim()
  .refine(isSupportedTenantTimezone, "Unsupported timezone");

export const createPlantSchema = z.object({
  body: z.object({
    name: plantName,
    address: plantAddress,
    state: plantLocation,
    district: plantLocation,
    mobile: plantMobile.optional(),
    latitude: latitude.nullable().optional(),
    longitude: longitude.nullable().optional(),
    timezone: plantTimezone.nullable().optional()
  }).strict(),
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
    responsibleUserId: z.string().uuid().nullable().optional(),
    latitude: latitude.nullable().optional(),
    longitude: longitude.nullable().optional(),
    timezone: plantTimezone.nullable().optional()
  }).strict().refine((value) => Object.keys(value).length > 0, "At least one plant field is required"),
  params: z.object({ id: z.string().uuid() }),
  query: z.object({})
});

export const setDefaultPlantSchema = z.object({
  body: z.object({}).default({}),
  params: z.object({ id: z.string().uuid() }),
  query: z.object({})
});
