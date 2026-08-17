import { z } from "zod";
const empty = z.object({});
const tenantParams = z.object({ tenantId: z.string().uuid() });
export const listSubscriptionPaymentsSchema = z.object({ body: empty, params: tenantParams, query: z.object({ page: z.coerce.number().int().min(1).optional(), pageSize: z.coerce.number().int().min(1).max(200).optional(), status: z.enum(["RECORDED", "CONFIRMED", "REVERSED"]).optional() }) });
export const recordSubscriptionPaymentSchema = z.object({
  body: z.object({
    amount: z.coerce.number().positive().max(1000000000),
    currency: z.string().regex(/^[A-Za-z]{3}$/).default("INR"),
    paymentMethod: z.enum(["UPI", "BANK_TRANSFER", "CASH", "CHEQUE", "ONLINE", "OTHER"]),
    paymentDate: z.string().datetime(),
    provider: z.string().trim().max(100).optional(),
    providerReference: z.string().trim().max(200).optional(),
    receiptReference: z.string().trim().max(200).optional(),
    status: z.enum(["RECORDED", "CONFIRMED"]).default("RECORDED"),
    notes: z.string().trim().max(1000).optional(),
    idempotencyKey: z.string().trim().min(8).max(120)
  }), params: tenantParams, query: empty
});
export const reverseSubscriptionPaymentSchema = z.object({ body: z.object({ reason: z.string().trim().min(3).max(500), idempotencyKey: z.string().trim().min(8).max(120) }), params: z.object({ tenantId: z.string().uuid(), paymentId: z.string().uuid() }), query: empty });
