import { z } from "zod";

export const createLabourEntrySchema = z.object({
  body: z.object({
    plantId: z.string().uuid(),
    productionId: z.string().uuid().optional(),
    contractorName: z.string().trim().min(1).max(120).optional(),
    labourGroupName: z.string().min(1),
    workerCount: z.number().int().positive(),
    workDate: z.string().datetime(),
    wageAmount: z.number().positive(),
    notes: z.string().optional(),
    idempotencyKey: z.string().min(1)
  }),
  params: z.object({}),
  query: z.object({})
});

export const listLabourEntriesSchema = z.object({
  body: z.object({}),
  params: z.object({}),
  query: z.object({
    plantId: z.string().uuid().optional(),
    productionId: z.string().uuid().optional(),
    contractorName: z.string().trim().min(1).max(120).optional(),
    search: z.string().trim().min(1).max(120).optional(),
    page: z.coerce.number().int().positive().optional(),
    pageSize: z.coerce.number().int().min(1).max(200).optional()
  })
});

export const labourSummarySchema = z.object({
  body: z.object({}),
  params: z.object({}),
  query: z.object({
    plantId: z.string().uuid().optional(),
    productionId: z.string().uuid().optional(),
    contractorName: z.string().trim().min(1).max(120).optional()
  })
});
