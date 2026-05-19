import { z } from "zod";

export const createDispatchSchema = z.object({
  body: z.object({
    saleId: z.string().uuid(),
    vehicleNumber: z.string().min(2).max(40),
    driverName: z.string().min(2).max(80),
    driverPhone: z.string().min(8).max(20).optional(),
    dispatchDate: z.string().datetime(),
    loadingNotes: z.string().max(1000).optional(),
    idempotencyKey: z.string().min(8).max(128)
  }),
  params: z.object({}),
  query: z.object({})
});

export const listDispatchesSchema = z.object({
  body: z.object({}),
  params: z.object({}),
  query: z.object({
    plantId: z.string().uuid().optional(),
    saleId: z.string().uuid().optional(),
    vehicleSearch: z.string().min(1).max(80).optional(),
    driverSearch: z.string().min(1).max(80).optional(),
    dispatchDateFrom: z.string().datetime().optional(),
    dispatchDateTo: z.string().datetime().optional(),
    dispatchStatus: z.enum(["PENDING", "LOADING", "IN_TRANSIT", "DELIVERED"]).optional(),
    page: z.coerce.number().int().min(1).optional(),
    pageSize: z.coerce.number().int().min(1).max(200).optional()
  })
});

export const getDispatchByIdSchema = z.object({
  body: z.object({}),
  params: z.object({ id: z.string().uuid() }),
  query: z.object({})
});

export const updateDispatchStatusSchema = z.object({
  body: z.object({
    dispatchStatus: z.enum(["LOADING", "IN_TRANSIT", "DELIVERED"]),
    idempotencyKey: z.string().min(8).max(128),
    expectedStatusVersion: z.coerce.number().int().min(0).optional()
  }),
  params: z.object({ id: z.string().uuid() }),
  query: z.object({})
});
