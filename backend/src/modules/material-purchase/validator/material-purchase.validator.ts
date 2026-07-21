import { z } from "zod";

export const createMaterialPurchaseSchema = z.object({
  body: z.object({
    plantId: z.string().uuid(),
    vendorId: z.string().uuid(),
    materialId: z.string().uuid(),
    quantity: z.coerce.number().positive(),
    rate: z.coerce.number().min(0),
    transportCost: z.coerce.number().min(0).optional().default(0),
    paymentStatus: z.enum(["PAID", "PARTIAL", "DUE"]),
    paidAmount: z.coerce.number().min(0).optional().default(0),
    paymentMethod: z.enum(["CASH", "UPI", "BANK_TRANSFER", "CHEQUE"]).optional(),
    paymentDate: z.string().datetime().optional(),
    paymentNotes: z.string().max(1000).optional(),
    invoiceNumber: z.string().max(120).optional(),
    purchaseDate: z.string().datetime(),
    notes: z.string().max(1000).optional(),
    idempotencyKey: z.string().min(8).max(128),
    cashierId: z.string().uuid().optional()
  }).superRefine((body, ctx) => {
    if (body.paymentStatus === "DUE") {
      if (body.paidAmount !== 0) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["paidAmount"], message: "For DUE purchases, paid amount must be 0" });
      }
      if (body.paymentMethod !== undefined) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["paymentMethod"], message: "Payment method must be omitted for DUE purchases" });
      }
      if (body.paymentDate !== undefined) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["paymentDate"], message: "Payment date must be omitted for DUE purchases" });
      }
      if (body.paymentNotes !== undefined) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["paymentNotes"], message: "Payment notes must be omitted for DUE purchases" });
      }
      if (body.cashierId !== undefined) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["cashierId"], message: "Cashier must be omitted for DUE purchases" });
      }
    } else {
      if (body.paidAmount <= 0) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["paidAmount"], message: "For PAID or PARTIAL purchases, paid amount must be greater than 0" });
      }
      if (!body.paymentMethod) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["paymentMethod"], message: "Payment method is required for paid or partial purchases" });
      }
      if (!body.cashierId) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["cashierId"], message: "Cashier is required for paid or partial purchases" });
      }
    }
  }),
  params: z.object({}),
  query: z.object({})
});

export const listMaterialPurchasesSchema = z.object({
  body: z.object({}),
  params: z.object({}),
  query: z.object({
    plantId: z.string().uuid().optional(),
    page: z.coerce.number().int().min(1).optional(),
    pageSize: z.coerce.number().int().min(1).max(200).optional()
  })
});

export const deleteMaterialPurchaseSchema = z.object({
  body: z.object({
    reason: z.string().min(1, "Reason is required").max(1000)
  }),
  params: z.object({
    id: z.string().uuid()
  }),
  query: z.object({})
});

