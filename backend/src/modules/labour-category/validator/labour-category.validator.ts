import { z } from "zod";

const createBody = z.object({
  name: z.string().trim().min(1, "Category name is required").max(100, "Category name is too long"),
  description: z.string().trim().max(255, "Description is too long").optional().nullable()
});

const updateBody = z.object({
  name: z.string().trim().min(1, "Category name is required").max(100, "Category name is too long").optional(),
  description: z.string().trim().max(255, "Description is too long").optional().nullable()
});

const statusBody = z.object({
  status: z.enum(["ACTIVE", "INACTIVE"], {
    errorMap: () => ({ message: "Status must be ACTIVE or INACTIVE" })
  })
});

export const createLabourCategorySchema = z.object({
  body: createBody,
  params: z.object({}),
  query: z.object({})
});

export const updateLabourCategorySchema = z.object({
  body: updateBody,
  params: z.object({ id: z.string() }),
  query: z.object({})
});

export const updateStatusSchema = z.object({
  body: statusBody,
  params: z.object({ id: z.string() }),
  query: z.object({})
});

export const listLabourCategoryQuerySchema = z.object({
  body: z.object({}),
  params: z.object({}),
  query: z.object({
    status: z.enum(["ACTIVE", "INACTIVE"]).optional(),
    search: z.string().optional(),
    page: z.coerce.number().int().min(1).default(1),
    pageSize: z.coerce.number().int().min(1).max(200).default(50)
  })
});
