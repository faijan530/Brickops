import { z } from "zod";

const empty = z.object({});
const indianMobile = z.string().regex(/^[6-9]\d{9}$/);
const gstin = z.string().regex(/^[0-9A-Z]{15}$/);
const planCode = z.string().trim().regex(/^[A-Z0-9_\-]{2,40}$/).transform((value) => value.toUpperCase());
const billingCycle = z.enum(["MONTHLY", "YEARLY"]);
const idempotencyKey = z.string().trim().min(12).max(120);
const providerVerificationBody = z.object({
  providerSubscriptionId: z.string().min(8).max(200),
  providerPaymentId: z.string().min(8).max(200),
  providerSignature: z.string().min(8).max(512)
}).strict();

export const billingAccountUpdateSchema = z.object({
  body: z.object({
    billingName: z.string().trim().min(2).max(160),
    billingEmail: z.string().trim().email().max(254).optional().nullable(),
    billingMobile: indianMobile,
    gstin: gstin.optional().nullable(),
    addressLine1: z.string().trim().max(200).optional().nullable(),
    addressLine2: z.string().trim().max(200).optional().nullable(),
    city: z.string().trim().max(120).optional().nullable(),
    state: z.string().trim().max(120).optional().nullable(),
    stateCode: z.string().regex(/^\d{2}$/).optional().nullable(),
    postalCode: z.string().regex(/^\d{6}$/).optional().nullable()
  }).strict(),
  params: empty,
  query: empty
});

export const checkoutCreateSchema = z.object({ body: z.object({ planCode, billingCycle, idempotencyKey }).strict(), params: empty, query: empty });
export const planChangePreviewSchema = z.object({ body: z.object({ planCode, billingCycle }).strict(), params: empty, query: empty });
export const planChangeConfirmSchema = z.object({ body: z.object({ planCode, billingCycle, idempotencyKey }).strict(), params: empty, query: empty });
export const cancellationScheduleSchema = z.object({ body: z.object({ idempotencyKey }).strict(), params: empty, query: empty });
export const paymentRecoveryStartSchema = z.object({ body: z.object({ idempotencyKey }).strict(), params: empty, query: empty });
export const paymentRecoveryConfirmSchema = z.object({ body: providerVerificationBody, params: empty, query: empty });
export const emptyBillingMutationSchema = z.object({ body: empty, params: empty, query: empty });

export const checkoutIdSchema = z.object({ body: empty, params: z.object({ checkoutId: z.string().uuid() }), query: empty });
export const checkoutConfirmSchema = z.object({ body: providerVerificationBody, params: z.object({ checkoutId: z.string().uuid() }), query: empty });
export const billingInvoiceIdSchema = z.object({ body: empty, params: z.object({ invoiceId: z.string().uuid() }), query: empty });
export const billingReceiptIdSchema = z.object({ body: empty, params: z.object({ receiptId: z.string().uuid() }), query: empty });

export type BillingAccountInput = z.infer<typeof billingAccountUpdateSchema>["body"];
export type CheckoutCreateInput = z.infer<typeof checkoutCreateSchema>["body"];
export type CheckoutConfirmInput = z.infer<typeof checkoutConfirmSchema>["body"];
export type PlanChangePreviewInput = z.infer<typeof planChangePreviewSchema>["body"];
export type PlanChangeConfirmInput = z.infer<typeof planChangeConfirmSchema>["body"];
export type CancellationScheduleInput = z.infer<typeof cancellationScheduleSchema>["body"];
export type PaymentRecoveryStartInput = z.infer<typeof paymentRecoveryStartSchema>["body"];
export type PaymentRecoveryConfirmInput = z.infer<typeof paymentRecoveryConfirmSchema>["body"];
