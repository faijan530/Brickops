import { z } from "zod";

const statusSchema = z.enum(["ACTIVE", "INACTIVE"]);
const idParams = z.object({ id: z.string().uuid() });

export const createBrickSchema = z.object({
  body: z.object({
    name: z.string().min(2),
    sizeLabel: z.string().min(1),
    description: z.string().max(500).optional()
  }),
  params: z.object({}),
  query: z.object({})
});

export const updateBrickSchema = z.object({
  body: z.object({
    name: z.string().min(2).optional(),
    sizeLabel: z.string().min(1).optional(),
    description: z.string().max(500).nullable().optional(),
    status: statusSchema.optional()
  }),
  params: idParams,
  query: z.object({})
});

export const deleteBrickSchema = z.object({
  body: z.object({}),
  params: idParams,
  query: z.object({})
});
