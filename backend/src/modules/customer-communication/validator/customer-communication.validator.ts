import { z } from "zod";

export const reminderPreviewSchema = z.object({
  body: z.object({ customerId: z.string().uuid() }),
  params: z.object({}),
  query: z.object({})
});

export const shareStartedSchema = z.object({
  body: z.object({
    type: z.enum(["INVOICE", "STATEMENT", "PAYMENT_RECEIPT", "OUTSTANDING_REMINDER", "ORDER", "CHALLAN"]),
    entityId: z.string().uuid()
  }),
  params: z.object({}),
  query: z.object({})
});
