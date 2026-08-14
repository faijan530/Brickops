import { z } from "zod";

const salesFilterQueryShape = {
  search: z.string().trim().min(1).max(120).optional(),
  invoiceNumber: z.string().trim().min(1).max(60).optional(),
  salesDateFrom: z.string().datetime().optional(),
  salesDateTo: z.string().datetime().optional(),
  paymentStatus: z.enum(["DUE", "PAID"]).optional(),
  plantId: z.string().uuid().optional(),
  customerId: z.string().uuid().optional(),
  salesStatus: z.enum(["COMPLETED", "CANCELLED"]).optional()
} as const;

const salesFilterQuerySchema = z.object(salesFilterQueryShape).refine((value) => !value.salesDateFrom || !value.salesDateTo || value.salesDateFrom <= value.salesDateTo, {
    message: "salesDateFrom cannot be after salesDateTo",
    path: ["salesDateFrom"]
  });

export const createSaleSchema = z.object({
  body: z.object({
    plantId: z.string().uuid(),
    customerId: z.string().uuid(),
    salesDate: z.string().datetime(),
    notes: z.string().max(1000).optional(),
    transportNotes: z.string().max(1000).optional(),
    idempotencyKey: z.string().min(8).max(128),
    invoiceType: z.enum(["GST", "NON_GST"]).optional(),
    receivedAmount: z.coerce.number().min(0).optional(),
    transportCharge: z.coerce.number().min(0).optional(),
    items: z.array(z.object({ brickSizeId: z.string().uuid(), quantity: z.coerce.number().positive(), rate: z.coerce.number().nonnegative() })).min(1),
    paymentMethod: z.enum(["CASH", "UPI", "BANK_TRANSFER", "CHEQUE"]).optional(),
    cashierId: z.string().uuid().optional(),
    useAdvance: z.boolean().optional()
  }).superRefine((body, ctx) => {
    const hasReceived = body.receivedAmount && body.receivedAmount > 0;
    if (hasReceived) {
      if (!body.paymentMethod) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["paymentMethod"], message: "Payment method is required when receivedAmount is greater than 0" });
      }
      if (!body.cashierId) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["cashierId"], message: "Cashier is required when receivedAmount is greater than 0" });
      }
    } else {
      if (body.paymentMethod !== undefined) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["paymentMethod"], message: "Payment method must be omitted when no amount is received" });
      }
      if (body.cashierId !== undefined) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["cashierId"], message: "Cashier must be omitted when no amount is received" });
      }
    }
  }),
  params: z.object({}),
  query: z.object({})
});

export const listSalesSchema = z.object({
  body: z.object({}),
  params: z.object({}),
  query: z
    .object({
      ...salesFilterQueryShape,
      page: z.coerce.number().int().min(1).optional(),
      pageSize: z.coerce.number().int().min(1).max(200).optional()
    })
    .refine((value) => !value.salesDateFrom || !value.salesDateTo || value.salesDateFrom <= value.salesDateTo, {
      message: "salesDateFrom cannot be after salesDateTo",
      path: ["salesDateFrom"]
    })
});

export const exportSalesPdfSchema = z.object({
  body: z.object({}),
  params: z.object({}),
  query: salesFilterQuerySchema
});

export const getSaleByIdSchema = z.object({
  body: z.object({}),
  params: z.object({ id: z.string().uuid() }),
  query: z.object({})
});

export const cancelSaleSchema = z.object({
  body: z.object({
    idempotencyKey: z.string().min(8).max(128)
  }),
  params: z.object({ id: z.string().uuid() }),
  query: z.object({})
});
