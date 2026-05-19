import { z } from "zod";

export const createDeliverySchema = z.object({
  body: z.object({
    dispatchId: z.string().uuid(),
    deliveredAt: z.string().datetime(),
    deliveryPhotoUrl: z.string().url().max(1000).optional(),
    idempotencyKey: z.string().min(8).max(128)
  }),
  params: z.object({}),
  query: z.object({})
});

export const listDeliveriesSchema = z.object({
  body: z.object({}),
  params: z.object({}),
  query: z.object({
    plantId: z.string().uuid().optional(),
    saleId: z.string().uuid().optional(),
    dispatchId: z.string().uuid().optional(),
    deliveredBy: z.string().uuid().optional(),
    search: z.string().min(1).max(120).optional(),
    deliveredAtFrom: z.string().datetime().optional(),
    deliveredAtTo: z.string().datetime().optional(),
    page: z.coerce.number().int().min(1).optional(),
    pageSize: z.coerce.number().int().min(1).max(200).optional()
  })
});

export const getDeliveryByIdSchema = z.object({
  body: z.object({}),
  params: z.object({ id: z.string().uuid() }),
  query: z.object({})
});
