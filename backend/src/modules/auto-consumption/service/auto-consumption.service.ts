import { Prisma } from "@prisma/client";
import { ProductionRecipeService } from "../../production-recipe/service/production-recipe.service";
import { roundCalculatedConsumption } from "../../../shared/utils/decimal-policy";

export class AutoConsumptionService {
  private readonly recipeService = new ProductionRecipeService();

  async calculate(input: {
    tenantId: string;
    brickSizeId: string;
    quantityProduced: number;
    recipeId?: string;
  }) {
    const recipe = await this.recipeService.resolveRecipeForBrick(input.tenantId, input.brickSizeId, input.recipeId);
    const quantityProduced = new Prisma.Decimal(input.quantityProduced);

    const materialConsumptions = recipe.materials.map((row) => {
      const calculated = roundCalculatedConsumption(new Prisma.Decimal(row.consumptionPerUnit).mul(quantityProduced));
      return {
        materialId: row.materialId,
        materialName: row.material.name,
        unitId: row.unitId,
        unitCode: row.unit.code,
        consumptionPerUnit: row.consumptionPerUnit,
        calculatedQuantity: calculated
      };
    });

    return {
      recipe: {
        id: recipe.id,
        name: recipe.name,
        brickSizeId: recipe.brickSizeId,
        version: recipe.version,
        isDefault: recipe.isDefault
      },
      quantityProduced,
      materialConsumptions
    };
  }
}
