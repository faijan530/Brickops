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

const finishedGoodSaleItemSchema = z.object({
  itemType: z.literal("FINISHED_GOOD").optional(),
  brickSizeId: z.string().uuid(),
  quantity: z.coerce.number().positive(),
  rate: z.coerce.number().nonnegative()
});

const materialSaleItemSchema = z.object({
  itemType: z.literal("MATERIAL"),
  materialId: z.string().uuid(),
  quantity: z.coerce.number().positive(),
  rate: z.coerce.number().nonnegative()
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
    items: z.array(z.union([materialSaleItemSchema, finishedGoodSaleItemSchema])).min(1),
    paymentMethod: z.enum(["CASH", "UPI", "BANK_TRANSFER", "CHEQUE"]).optional(),
    cashierId: z.string().uuid().optional(),
    useAdvance: z.boolean().optional()
  }).superRefine((body, ctx) => {
    const hasReceived = Boolean(body.receivedAmount && body.receivedAmount > 0);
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

    const hasMaterial = body.items.some((item) => item.itemType === "MATERIAL");
    const hasFinished = body.items.some((item) => item.itemType !== "MATERIAL");
    if (hasMaterial && hasFinished) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["items"],
        message: "Finished bricks and purchased materials must be posted as separate sales in this release"
      });
    }
  }),
  params: z.object({}),
  query: z.object({})
});

export const listSaleMaterialsSchema = z.object({
  body: z.object({}),
  params: z.object({}),
  query: z.object({
    plantId: z.string().uuid(),
    includeNonSellable: z.enum(["true", "false"]).optional()
  })
});

export const updateSaleMaterialConfigSchema = z.object({
  body: z.object({
    isSellable: z.boolean(),
    defaultSaleRate: z.coerce.number().nonnegative().nullable().optional(),
    salesDescription: z.string().trim().max(300).nullable().optional(),
    hsnCode: z.string().trim().max(20).nullable().optional(),
    defaultGstRate: z.coerce.number().min(0).max(100).nullable().optional()
  }),
  params: z.object({ materialId: z.string().uuid() }),
  query: z.object({})
});

export const setSaleMaterialValuationSchema = z.object({
  body: z.object({
    plantId: z.string().uuid(),
    unitCost: z.coerce.number().nonnegative(),
    reason: z.string().trim().min(3).max(300)
  }),
  params: z.object({ materialId: z.string().uuid() }),
  query: z.object({})
});

export const listSalesSchema = z.object({
  body: z.object({}),
  params: z.object({}),
  query: z.object({
    ...salesFilterQueryShape,
    page: z.coerce.number().int().min(1).optional(),
    pageSize: z.coerce.number().int().min(1).max(200).optional()
  }).refine((value) => !value.salesDateFrom || !value.salesDateTo || value.salesDateFrom <= value.salesDateTo, {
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
  body: z.object({ idempotencyKey: z.string().min(8).max(128) }),
  params: z.object({ id: z.string().uuid() }),
  query: z.object({})
});
