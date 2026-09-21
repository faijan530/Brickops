import { z } from "zod";

export const getCustomerPaymentReceiptSchema = z.object({
  body: z.object({}),
  params: z.object({ paymentId: z.string().uuid() }),
  query: z.object({})
});
