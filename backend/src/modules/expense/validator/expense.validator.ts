import { z } from "zod";

const paymentMethodSchema = z.enum(["CASH", "UPI", "BANK_TRANSFER", "CHEQUE"]);
const expenseStatusSchema = z.enum(["ACTIVE", "CANCELLED"]);
const expenseIdParams = z.object({ id: z.string().uuid() });

export const createExpenseSchema = z.object({
  body: z.object({
    plantId: z.string().uuid(),
    categoryId: z.string().uuid(),
    amount: z.coerce.number().positive("Amount must be greater than zero"),
    expenseDate: z.string().datetime(),
    paymentMethod: paymentMethodSchema.optional(),
    paidByUserId: z.string().uuid().optional(),
    paymentTimestamp: z.string().datetime().optional(),
    paymentNotes: z.string().trim().max(1000).optional(),
    notes: z.string().trim().max(1000).optional(),
    idempotencyKey: z.string().min(8).max(128),
    cashierId: z.string().uuid().optional()
  }),
  params: z.object({}),
  query: z.object({})
}).superRefine((input, ctx) => {
  const expenseDate = new Date(input.body.expenseDate);
  if (!Number.isNaN(expenseDate.getTime()) && expenseDate.getTime() > Date.now()) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["body", "expenseDate"], message: "Expense date cannot be in the future" });
  }

  if (input.body.paymentTimestamp) {
    const paymentTimestamp = new Date(input.body.paymentTimestamp);
    if (!Number.isNaN(paymentTimestamp.getTime()) && paymentTimestamp.getTime() > Date.now()) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["body", "paymentTimestamp"], message: "Payment timestamp cannot be in the future" });
    }
  }

  if (input.body.paymentTimestamp && !input.body.paymentMethod) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["body", "paymentMethod"], message: "Payment method is required when payment timestamp is provided" });
  }
});

export const listExpensesSchema = z.object({
  body: z.object({}),
  params: z.object({}),
  query: z.object({
    search: z.string().trim().min(1).max(120).optional(),
    plantId: z.string().uuid().optional(),
    categoryId: z.string().uuid().optional(),
    paymentMethod: paymentMethodSchema.optional(),
    status: expenseStatusSchema.optional(),
    expenseDateFrom: z.string().datetime().optional(),
    expenseDateTo: z.string().datetime().optional(),
    page: z.coerce.number().int().min(1).optional(),
    pageSize: z.coerce.number().int().min(1).max(200).optional()
  })
});

export const getExpenseByIdSchema = z.object({
  body: z.object({}),
  params: expenseIdParams,
  query: z.object({})
});

export const updateExpenseSchema = z.object({
  body: z.object({
    categoryId: z.string().uuid().optional(),
    amount: z.coerce.number().positive("Amount must be greater than zero").optional(),
    expenseDate: z.string().datetime().optional(),
    paymentMethod: paymentMethodSchema.nullable().optional(),
    paidByUserId: z.string().uuid().nullable().optional(),
    paymentTimestamp: z.string().datetime().nullable().optional(),
    paymentNotes: z.string().trim().max(1000).nullable().optional(),
    notes: z.string().trim().max(1000).nullable().optional(),
    status: expenseStatusSchema.optional(),
    idempotencyKey: z.string().min(8).max(128)
  }),
  params: expenseIdParams,
  query: z.object({})
}).superRefine((input, ctx) => {
  if (!input.body.status && input.body.categoryId === undefined && input.body.amount === undefined && input.body.expenseDate === undefined && input.body.paymentMethod === undefined && input.body.paidByUserId === undefined && input.body.paymentTimestamp === undefined && input.body.paymentNotes === undefined && input.body.notes === undefined) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["body"], message: "At least one expense field must be updated" });
  }

  if (input.body.expenseDate) {
    const expenseDate = new Date(input.body.expenseDate);
    if (!Number.isNaN(expenseDate.getTime()) && expenseDate.getTime() > Date.now()) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["body", "expenseDate"], message: "Expense date cannot be in the future" });
    }
  }

  if (input.body.paymentTimestamp) {
    const paymentTimestamp = new Date(input.body.paymentTimestamp);
    if (!Number.isNaN(paymentTimestamp.getTime()) && paymentTimestamp.getTime() > Date.now()) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["body", "paymentTimestamp"], message: "Payment timestamp cannot be in the future" });
    }
  }

  if (input.body.paymentTimestamp && input.body.paymentMethod === undefined) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["body", "paymentMethod"], message: "Payment method must be provided when updating payment timestamp" });
  }
});
