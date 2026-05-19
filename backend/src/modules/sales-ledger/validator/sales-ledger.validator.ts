import { z } from "zod";

export const listSalesLedgerSchema = z.object({
  body: z.object({}),
  params: z.object({ saleId: z.string().uuid() }),
  query: z.object({})
});
