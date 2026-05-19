import { Prisma } from "@prisma/client";

const asMoney = (value: number | Prisma.Decimal) => new Prisma.Decimal(value).toDecimalPlaces(2);

export function calculateSaleTotals(input: { quantity: number; rate: number; invoiceType: "GST" | "NON_GST"; receivedAmount: number }) {
  const subtotal = asMoney(input.quantity * input.rate);
  const gstAmount = input.invoiceType === "GST" ? asMoney(subtotal.mul(0.18)) : asMoney(0);
  const totalAmount = asMoney(subtotal.add(gstAmount));
  if (input.receivedAmount < 0) throw new Error("Invalid paid amount: cannot be negative");
  if (input.receivedAmount > Number(totalAmount.toString())) throw new Error("Invalid paid amount: cannot exceed total amount");
  const paidAmount = asMoney(input.receivedAmount);
  const dueAmount = asMoney(totalAmount.sub(paidAmount));
  return {
    subtotal,
    gstAmount,
    totalAmount,
    paidAmount,
    dueAmount
  };
}
