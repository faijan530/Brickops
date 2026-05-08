import { z } from "zod";

const idParams = z.object({ id: z.string().uuid() });

export const createMaterialSchema = z.object({
  body: z.object({ name: z.string().min(2), unitId: z.string().uuid(), description: z.string().max(500).optional() }),
  params: z.object({}),
  query: z.object({})
});

export const updateMaterialSchema = z.object({
  body: z.object({ name: z.string().min(2).optional(), unitId: z.string().uuid().optional(), description: z.string().max(500).nullable().optional(), status: z.enum(["ACTIVE", "INACTIVE"]).optional() }),
  params: idParams,
  query: z.object({})
});

export const deleteMaterialSchema = z.object({ body: z.object({}), params: idParams, query: z.object({}) });
