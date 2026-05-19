import { z } from "zod";

export const createSaleSchema = z.object({
  body: z.object({
    plantId: z.string().uuid(),
    customerId: z.string().uuid(),
    salesDate: z.string().datetime(),
    deliveryDate: z.string().datetime().optional(),
    notes: z.string().max(1000).optional(),
    idempotencyKey: z.string().min(8).max(128),
    initialStatus: z.enum(["DRAFT", "CONFIRMED"]).optional(),
    invoiceType: z.enum(["GST", "NON_GST"]).optional(),
    receivedAmount: z.coerce.number().min(0).optional(),
    items: z.array(z.object({ brickSizeId: z.string().uuid(), quantity: z.coerce.number().positive(), rate: z.coerce.number().nonnegative() })).min(1)
  }),
  params: z.object({}),
  query: z.object({})
});

export const listSalesSchema = z.object({
  body: z.object({}),
  params: z.object({}),
  query: z.object({
    search: z.string().trim().min(1).max(120).optional(),
    invoiceNumber: z.string().trim().min(1).max(60).optional(),
    salesDateFrom: z.string().datetime().optional(),
    salesDateTo: z.string().datetime().optional(),
    plantId: z.string().uuid().optional(),
    customerId: z.string().uuid().optional(),
    salesStatus: z.enum(["DRAFT", "CONFIRMED", "DISPATCHED", "DELIVERED", "COMPLETED", "CANCELLED"]).optional(),
    page: z.coerce.number().int().min(1).optional(),
    pageSize: z.coerce.number().int().min(1).max(200).optional()
  })
});

export const getSaleByIdSchema = z.object({
  body: z.object({}),
  params: z.object({ id: z.string().uuid() }),
  query: z.object({})
});

export const updateSaleStatusSchema = z.object({
  body: z.object({
    salesStatus: z.enum(["CONFIRMED", "DISPATCHED", "DELIVERED", "COMPLETED", "CANCELLED"]),
    idempotencyKey: z.string().min(8).max(128),
    expectedStatusVersion: z.coerce.number().int().min(0).optional()
  }),
  params: z.object({ id: z.string().uuid() }),
  query: z.object({})
});
