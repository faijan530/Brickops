import { prisma } from "../../../core/prisma/client";

export class OnboardingRepository {
  async createFirstPlant(input: {
    tenantId: string;
    userId: string;
    plantName: string;
    address: string;
    state: string;
    district: string;
    mobile?: string;
  }) {
    return prisma.$transaction(async (tx) => {
      const dup = await tx.plant.findFirst({ where: { tenantId: input.tenantId, name: input.plantName, deletedAt: null } });
      if (dup) {
        throw new Error("DUPLICATE_PLANT_NAME");
      }

      await tx.userPlant.updateMany({ where: { tenantId: input.tenantId, userId: input.userId }, data: { isActive: false } });
      await tx.plant.updateMany({ where: { tenantId: input.tenantId, isDefault: true }, data: { isDefault: false } });

      const plant = await tx.plant.create({
        data: {
          tenantId: input.tenantId,
          name: input.plantName,
          address: input.address,
          state: input.state,
          district: input.district,
          mobile: input.mobile,
          isDefault: true
        }
      });

      await tx.userPlant.create({ data: { tenantId: input.tenantId, userId: input.userId, plantId: plant.id, isActive: true } });

      const onboarding = await tx.onboardingStatus.update({ where: { tenantId: input.tenantId }, data: { plantSetupCompleted: true, completed: false, nextStep: "MASTER_SETUP" } });

      await tx.session.updateMany({ where: { tenantId: input.tenantId, userId: input.userId, status: "ACTIVE" }, data: { activePlantId: plant.id } });

      return { plant, onboarding };
    });
  }

  async applyDefaultMasters(input: {
    tenantId: string;
    useDefaultBrickSizes: boolean;
    useDefaultUnits: boolean;
    useDefaultMaterialTypes: boolean;
    useDefaultExpenseCategories: boolean;
  }) {
    return prisma.$transaction(async (tx) => {
      if (input.useDefaultBrickSizes) {
        const brickDefaults = [
          { name: "9 Inch Brick", sizeLabel: "9 Inch" },
          { name: "8 Inch Brick", sizeLabel: "8 Inch" }
        ];
        for (const item of brickDefaults) {
          await tx.brickSize.upsert({ where: { tenantId_name: { tenantId: input.tenantId, name: item.name } }, create: { tenantId: input.tenantId, name: item.name, sizeLabel: item.sizeLabel }, update: {} });
        }
      }

      if (input.useDefaultUnits) {
        const units = [
          { name: "Piece", code: "PCS" },
          { name: "KG", code: "KG" },
          { name: "Ton", code: "TON" },
          { name: "Bag", code: "BAG" }
        ];
        for (const item of units) {
          await tx.unit.upsert({ where: { tenantId_name: { tenantId: input.tenantId, name: item.name } }, create: { tenantId: input.tenantId, name: item.name, code: item.code }, update: { code: item.code } });
        }
      }

      const tonUnit = await tx.unit.findFirst({ where: { tenantId: input.tenantId, name: "Ton", deletedAt: null } });
      const bagUnit = await tx.unit.findFirst({ where: { tenantId: input.tenantId, name: "Bag", deletedAt: null } });

      if (input.useDefaultMaterialTypes) {
        if (tonUnit) {
          for (const name of ["Fly Ash", "Sand", "Bheksi"]) {
            await tx.materialType.upsert({ where: { tenantId_name: { tenantId: input.tenantId, name } }, create: { tenantId: input.tenantId, name, unitId: tonUnit.id }, update: { unitId: tonUnit.id } });
          }
        }
        if (bagUnit) {
          await tx.materialType.upsert({ where: { tenantId_name: { tenantId: input.tenantId, name: "Cement" } }, create: { tenantId: input.tenantId, name: "Cement", unitId: bagUnit.id }, update: { unitId: bagUnit.id } });
        }
      }

      if (input.useDefaultExpenseCategories) {
        for (const name of ["Diesel", "Labour", "Maintenance", "Miscellaneous"]) {
          await tx.expenseCategory.upsert({ where: { tenantId_name: { tenantId: input.tenantId, name } }, create: { tenantId: input.tenantId, name }, update: {} });
        }
      }

      return tx.onboardingStatus.update({
        where: { tenantId: input.tenantId },
        data: {
          masterSetupCompleted: true,
          completed: true,
          nextStep: "COMPLETED"
        }
      });
    });
  }

  async getOnboardingStatus(tenantId: string) {
    return prisma.onboardingStatus.findUnique({ where: { tenantId } });
  }
}
