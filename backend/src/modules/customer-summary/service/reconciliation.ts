import { Prisma } from "@prisma/client";

const asNumber = (value: Prisma.Decimal | number | string) => Number(value);

export function computeOutstandingFromTotals(input: {
  totalSales: Prisma.Decimal | number | string;
  totalReceived: Prisma.Decimal | number | string;
}) {
  return asNumber(input.totalSales) - asNumber(input.totalReceived);
}

export function isOutstandingConsistent(input: {
  totalSales: Prisma.Decimal | number | string;
  totalReceived: Prisma.Decimal | number | string;
  currentOutstanding: Prisma.Decimal | number | string;
  availableAdvance?: Prisma.Decimal | number | string;
}) {
  const currentOutstanding = asNumber(input.currentOutstanding);
  const availableAdvance = asNumber(input.availableAdvance ?? 0);
  return currentOutstanding >= -0.000001 && availableAdvance >= -0.000001;
}

export function assertOutstandingConsistent(input: {
  totalSales: Prisma.Decimal | number | string;
  totalReceived: Prisma.Decimal | number | string;
  currentOutstanding: Prisma.Decimal | number | string;
  availableAdvance?: Prisma.Decimal | number | string;
}) {
  if (!isOutstandingConsistent(input)) {
    throw new Error("Customer outstanding invariant mismatch");
  }
}
