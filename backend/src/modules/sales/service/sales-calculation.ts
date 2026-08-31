import { Prisma } from "@prisma/client";

const asMoney = (value: number | Prisma.Decimal) => new Prisma.Decimal(value).toDecimalPlaces(2);

/**
 * Legacy sales totals calculation with fixed 18% GST assumption.
 * Explicitly preserved ONLY for historical/legacy compatibility paths when invoiceType is omitted.
 * GST V2 uses GstTaxService / GstCompliantTaxService with master-data driven tax rates.
 */
export function calculateSaleTotals(input: {
  quantity: number;
  rate: number;
  transportCharge?: number;
  invoiceType: "GST" | "NON_GST";
  receivedAmount: number;
}) {
  const subtotal = asMoney(input.quantity * input.rate);
  const transportCharge = asMoney(input.transportCharge ?? 0);
  if (transportCharge.lessThan(0)) throw new Error("Invalid transport charge: cannot be negative");
  const taxableAmount = asMoney(subtotal.add(transportCharge));
  const gstAmount = input.invoiceType === "GST" ? asMoney(taxableAmount.mul(0.18)) : asMoney(0);
  const totalAmount = asMoney(taxableAmount.add(gstAmount));
  if (input.receivedAmount < 0) throw new Error("Invalid paid amount: cannot be negative");
  if (input.receivedAmount > Number(totalAmount.toString())) throw new Error("Invalid paid amount: cannot exceed total amount");
  const paidAmount = asMoney(input.receivedAmount);
  const dueAmount = asMoney(totalAmount.sub(paidAmount));
  return {
    subtotal,
    transportCharge,
    taxableAmount,
    gstAmount,
    totalAmount,
    paidAmount,
    dueAmount
  };
}
