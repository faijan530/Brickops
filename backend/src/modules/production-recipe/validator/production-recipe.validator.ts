import { z } from "zod";
import { DECIMAL_POLICY } from "../../../shared/utils/decimal-policy";

const decimalPattern = /^-?\d+(\.\d+)?$/;

const consumptionSchema = z.union([z.number(), z.string().trim()]).superRefine((value, ctx) => {
  const raw = typeof value === "number" ? value.toString() : value;
  if (!decimalPattern.test(raw)) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Consumption must be a valid decimal number" });
    return;
  }
  if (/[eE]/.test(raw)) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Scientific notation is not allowed" });
    return;
  }
  const normalized = raw.replace(/^-/, "");
  const [intPart, fracPart = ""] = normalized.split(".");
  const precision = intPart.replace(/^0+/, "").length + fracPart.length;
  if (precision > DECIMAL_POLICY.RECIPE_CONSUMPTION_MAX_PRECISION) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Consumption exceeds max precision" });
    return;
  }
  if (fracPart.length > DECIMAL_POLICY.RECIPE_CONSUMPTION_MAX_SCALE) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Consumption exceeds max decimal scale" });
    return;
  }
  const asNumber = Number(raw);
  if (!Number.isFinite(asNumber) || asNumber <= 0) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Consumption per brick must be greater than zero" });
  }
}).transform((value) => Number(value));

const recipeMaterialSchema = z.object({
  materialId: z.string().uuid(),
  unitId: z.string().uuid(),
  consumptionPerUnit: consumptionSchema
});

export const createProductionRecipeSchema = z.object({
  body: z.object({
    name: z.string().min(1),
    brickSizeId: z.string().uuid(),
    isDefault: z.boolean().default(false),
    isActive: z.boolean().default(true),
    idempotencyKey: z.string().min(1).optional(),
    materials: z.array(recipeMaterialSchema).min(1, "At least one material is required")
  }),
  params: z.object({}),
  query: z.object({})
});

export const updateProductionRecipeSchema = z.object({
  body: z.object({
    name: z.string().min(1).optional(),
    isDefault: z.boolean().optional(),
    isActive: z.boolean().optional(),
    version: z.number().int().positive().optional(),
    idempotencyKey: z.string().min(1).optional(),
    materials: z.array(recipeMaterialSchema).min(1).optional()
  }),
  params: z.object({ id: z.string().uuid() }),
  query: z.object({})
});

const parseBooleanString = (value: unknown) => {
  if (value === undefined) return undefined;
  if (value === "true" || value === true) return true;
  if (value === "false" || value === false) return false;
  return value;
};

export const listProductionRecipeSchema = z.object({
  body: z.object({}),
  params: z.object({}),
  query: z.object({
    page: z.coerce.number().int().positive().optional(),
    pageSize: z.coerce.number().int().min(1).max(100).optional(),
    search: z.string().trim().min(1).optional(),
    brickSizeId: z.string().uuid().optional(),
    isDefault: z.preprocess(parseBooleanString, z.boolean().optional()),
    isActive: z.preprocess(parseBooleanString, z.boolean().optional())
  })
});

export const getProductionRecipeByIdSchema = z.object({
  body: z.object({}),
  params: z.object({ id: z.string().uuid() }),
  query: z.object({})
});
