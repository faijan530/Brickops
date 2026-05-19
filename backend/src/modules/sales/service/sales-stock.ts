import { Prisma } from "@prisma/client";

export function aggregateSaleItemQuantities(items: Array<{ brickSizeId: string; quantity: Prisma.Decimal | number }>) {
  const aggregate = new Map<string, Prisma.Decimal>();
  for (const row of items) {
    const prev = aggregate.get(row.brickSizeId) ?? new Prisma.Decimal(0);
    aggregate.set(row.brickSizeId, prev.add(row.quantity));
  }
  return aggregate;
}

export function hasProjectedNegativeStock(availableQuantity: Prisma.Decimal | number, requestedQuantity: Prisma.Decimal | number) {
  const remaining = new Prisma.Decimal(availableQuantity).sub(requestedQuantity);
  return remaining.lessThan(0);
}
