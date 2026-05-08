import { z } from "zod";

const idParams = z.object({ id: z.string().uuid() });

export const createUnitSchema = z.object({
  body: z.object({ name: z.string().min(2), code: z.string().min(1).max(10) }),
  params: z.object({}),
  query: z.object({})
});

export const updateUnitSchema = z.object({
  body: z.object({ name: z.string().min(2).optional(), code: z.string().min(1).max(10).optional(), status: z.enum(["ACTIVE", "INACTIVE"]).optional() }),
  params: idParams,
  query: z.object({})
});

export const deleteUnitSchema = z.object({ body: z.object({}), params: idParams, query: z.object({}) });
