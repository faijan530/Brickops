import { Prisma } from "@prisma/client";

export const DECIMAL_POLICY = {
  RECIPE_CONSUMPTION_MAX_PRECISION: 14,
  RECIPE_CONSUMPTION_MAX_SCALE: 6,
  CALCULATED_CONSUMPTION_SCALE: 3,
  COST_MONEY_SCALE: 2,
  COST_PER_BRICK_SCALE: 4
} as const;

export function roundCalculatedConsumption(value: Prisma.Decimal | number | string) {
  return new Prisma.Decimal(value).toDecimalPlaces(
    DECIMAL_POLICY.CALCULATED_CONSUMPTION_SCALE,
    Prisma.Decimal.ROUND_HALF_UP
  );
}

export function roundCostMoney(value: Prisma.Decimal | number | string) {
  return new Prisma.Decimal(value).toDecimalPlaces(
    DECIMAL_POLICY.COST_MONEY_SCALE,
    Prisma.Decimal.ROUND_HALF_UP
  );
}

export function roundCostPerBrick(value: Prisma.Decimal | number | string) {
  return new Prisma.Decimal(value).toDecimalPlaces(
    DECIMAL_POLICY.COST_PER_BRICK_SCALE,
    Prisma.Decimal.ROUND_HALF_UP
  );
}
