import type { ProductionRecipeDto } from "./api";

export const CALC_POLICY = {
  CALCULATED_CONSUMPTION_SCALE: 3,
  COST_MONEY_SCALE: 2,
  COST_PER_BRICK_SCALE: 4
} as const;

export function roundCalculatedQuantity(value: number) {
  const factor = 10 ** CALC_POLICY.CALCULATED_CONSUMPTION_SCALE;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

export function calculateFromRecipe(recipe: ProductionRecipeDto, quantityProduced: number) {
  return recipe.materials.map((row) => {
    const perUnit = Number(row.consumptionPerUnit);
    const calculated = roundCalculatedQuantity(perUnit * quantityProduced);
    return {
      materialId: row.materialId,
      materialName: row.material?.name ?? "",
      unitId: row.unitId,
      unitCode: row.unit?.code ?? "",
      consumptionPerUnit: String(row.consumptionPerUnit),
      calculatedQuantity: calculated.toFixed(CALC_POLICY.CALCULATED_CONSUMPTION_SCALE)
    };
  });
}

export function roundCostMoney(value: number) {
  const factor = 10 ** CALC_POLICY.COST_MONEY_SCALE;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

export function roundCostPerBrick(value: number) {
  const factor = 10 ** CALC_POLICY.COST_PER_BRICK_SCALE;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}
