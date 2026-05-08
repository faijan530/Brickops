import { z } from "zod";
const idParams = z.object({ id: z.string().uuid() });

export const createExpenseCategorySchema = z.object({
  body: z.object({ name: z.string().min(2), description: z.string().max(500).optional() }),
  params: z.object({}),
  query: z.object({})
});

export const updateExpenseCategorySchema = z.object({
  body: z.object({ name: z.string().min(2).optional(), description: z.string().max(500).nullable().optional(), status: z.enum(["ACTIVE", "INACTIVE"]).optional() }),
  params: idParams,
  query: z.object({})
});

export const deleteExpenseCategorySchema = z.object({ body: z.object({}), params: idParams, query: z.object({}) });
