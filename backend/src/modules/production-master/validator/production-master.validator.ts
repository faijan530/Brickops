import { z } from "zod";

const statusSchema = z.enum(["ACTIVE", "INACTIVE"]);
const idParams = z.object({ id: z.string().uuid() });
const timeOfDaySchema = z
  .string()
  .trim()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Time must use HH:mm format");

export const listProductionMastersSchema = z.object({
  body: z.object({}).default({}),
  params: z.object({}),
  query: z.object({
    plantId: z.string().uuid().optional(),
    status: statusSchema.optional()
  }).strict()
});

export const createMachineSchema = z.object({
  body: z.object({
    plantId: z.string().uuid(),
    name: z.string().trim().min(2).max(100),
    code: z.string().trim().min(1).max(30).optional()
  }).strict(),
  params: z.object({}),
  query: z.object({})
});

export const updateMachineSchema = z.object({
  body: z.object({
    name: z.string().trim().min(2).max(100).optional(),
    code: z.string().trim().min(1).max(30).nullable().optional(),
    status: statusSchema.optional()
  }).strict().refine((value) => Object.keys(value).length > 0, "At least one field is required"),
  params: idParams,
  query: z.object({})
});

export const createShiftSchema = z.object({
  body: z.object({
    plantId: z.string().uuid(),
    name: z.string().trim().min(2).max(100),
    startTime: timeOfDaySchema.optional(),
    endTime: timeOfDaySchema.optional()
  }).strict(),
  params: z.object({}),
  query: z.object({})
});

export const updateShiftSchema = z.object({
  body: z.object({
    name: z.string().trim().min(2).max(100).optional(),
    startTime: timeOfDaySchema.nullable().optional(),
    endTime: timeOfDaySchema.nullable().optional(),
    status: statusSchema.optional()
  }).strict().refine((value) => Object.keys(value).length > 0, "At least one field is required"),
  params: idParams,
  query: z.object({})
});


export const listProductionSupervisorsSchema = z.object({
  body: z.object({}).default({}),
  params: z.object({}),
  query: z.object({
    plantId: z.string().uuid()
  }).strict()
});
