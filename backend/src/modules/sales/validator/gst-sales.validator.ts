import { z } from "zod";
import { gstinStateCode, isValidGstin } from "../../../shared/utils/gst";

const finishedGoodItem = z.object({
  itemType: z.literal("FINISHED_GOOD").optional(),
  brickSizeId: z.string().uuid(),
  quantity: z.coerce.number().int().positive(),
  rate: z.coerce.number().nonnegative()
});

const materialItem = z.object({
  itemType: z.literal("MATERIAL"),
  materialId: z.string().uuid(),
  quantity: z.coerce.number().positive(),
  rate: z.coerce.number().nonnegative()
});

const saleItems = z.array(z.union([materialItem, finishedGoodItem])).min(1).superRefine((items, ctx) => {
  const hasMaterial = items.some((item) => item.itemType === "MATERIAL");
  const hasFinished = items.some((item) => item.itemType !== "MATERIAL");
  if (hasMaterial && hasFinished) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: "Finished bricks and purchased materials must be posted as separate sales in this release"
    });
  }
});

const pricingTaxMode = z.enum(["EXCLUSIVE_OF_TAX", "INCLUSIVE_OF_TAX"]);
const validGstin = z.string().trim().toUpperCase().refine(isValidGstin, "Enter a valid GSTIN with a correct checksum");

export const gstCreateSaleSchema = z.object({
  body: z.object({
    plantId: z.string().uuid(),
    customerId: z.string().uuid(),
    salesDate: z.string().datetime(),
    notes: z.string().max(1000).optional(),
    transportNotes: z.string().max(1000).optional(),
    idempotencyKey: z.string().min(8).max(128),
    // Keep undefined intact so older clients can retain the historical sale contract.
    // Current BrickOps clients always send GST or NON_GST explicitly and use GST V2.
    invoiceType: z.enum(["GST", "NON_GST"]).optional(),
    pricingTaxMode: pricingTaxMode.default("EXCLUSIVE_OF_TAX"),
    receivedAmount: z.coerce.number().min(0).optional(),
    transportCharge: z.coerce.number().min(0).optional(),
    items: saleItems,
    paymentMethod: z.enum(["CASH", "UPI", "BANK_TRANSFER", "CHEQUE"]).optional(),
    cashierId: z.string().uuid().optional(),
    useAdvance: z.boolean().optional()
  }).superRefine((body, ctx) => {
    const hasReceived = Boolean(body.receivedAmount && body.receivedAmount > 0);
    if (hasReceived && !body.paymentMethod) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["paymentMethod"], message: "Payment method is required when an amount is received" });
    }
    if (hasReceived && !body.cashierId) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["cashierId"], message: "Cashier is required when an amount is received" });
    }
    if (!hasReceived && body.paymentMethod !== undefined) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["paymentMethod"], message: "Payment method must be omitted when no amount is received" });
    }
    if (!hasReceived && body.cashierId !== undefined) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["cashierId"], message: "Cashier must be omitted when no amount is received" });
    }
  }),
  params: z.object({}),
  query: z.object({})
});

export const gstTaxPreviewSchema = z.object({
  body: z.object({
    plantId: z.string().uuid(),
    customerId: z.string().uuid(),
    salesDate: z.string().datetime(),
    invoiceType: z.enum(["GST", "NON_GST"]),
    pricingTaxMode: pricingTaxMode.default("EXCLUSIVE_OF_TAX"),
    transportCharge: z.coerce.number().min(0).optional(),
    items: saleItems
  }),
  params: z.object({}),
  query: z.object({})
});

export const gstSetupSchema = z.object({
  body: z.object({}),
  params: z.object({}),
  query: z.object({ plantId: z.string().uuid() })
});

export const gstRegistrationSchema = z.object({
  body: z.object({
    plantId: z.string().uuid(),
    gstRegistered: z.boolean(),
    gstin: validGstin.nullable().optional(),
    legalName: z.string().trim().min(1).max(200),
    tradeName: z.string().trim().max(200).nullable().optional(),
    address: z.string().trim().max(1000).nullable().optional(),
    stateCode: z.string().regex(/^\d{2}$/),
    brickTaxScheme: z.string().trim().max(80).nullable().optional(),
    defaultBrickHsnCode: z.string().trim().regex(/^\d{4,8}$/).nullable().optional(),
    defaultBrickGstRate: z.coerce.number().min(0).max(100).nullable().optional(),
    effectiveFrom: z.string().datetime().optional()
  }).superRefine((body, ctx) => {
    if (body.gstRegistered && !body.gstin) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["gstin"], message: "GSTIN is required for a GST-registered plant" });
    }
    if (body.gstRegistered && body.gstin && gstinStateCode(body.gstin) !== body.stateCode) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["stateCode"], message: "GSTIN state code must match the selected registration state" });
    }
    if (body.defaultBrickHsnCode && body.defaultBrickGstRate === null) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["defaultBrickGstRate"], message: "Default brick GST rate is required with default HSN" });
    }
  }),
  params: z.object({}),
  query: z.object({})
});

export const gstItemProfileSchema = z.object({
  body: z.object({
    itemType: z.enum(["FINISHED_GOOD", "MATERIAL"]),
    brickSizeId: z.string().uuid().nullable().optional(),
    materialId: z.string().uuid().nullable().optional(),
    hsnCode: z.string().trim().regex(/^\d{4,8}$/),
    taxability: z.enum(["TAXABLE", "EXEMPT", "NIL_RATED", "NON_GST"]),
    gstRate: z.coerce.number().min(0).max(100),
    effectiveFrom: z.string().datetime().optional(),
    sourceNote: z.string().trim().max(500).nullable().optional()
  }).superRefine((body, ctx) => {
    if (body.itemType === "FINISHED_GOOD") {
      if (!body.brickSizeId || body.materialId) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["brickSizeId"], message: "Finished-good tax profile requires only brickSizeId" });
      }
    } else if (!body.materialId || body.brickSizeId) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["materialId"], message: "Material tax profile requires only materialId" });
    }
    if (body.taxability === "TAXABLE" && body.gstRate <= 0) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["gstRate"], message: "Taxable items require a GST rate greater than zero" });
    }
    if (body.taxability !== "TAXABLE" && body.gstRate !== 0) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["gstRate"], message: "Exempt, nil-rated and non-GST items must use 0%" });
    }
  }),
  params: z.object({}),
  query: z.object({})
});
