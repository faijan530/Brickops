import { AppError } from "../../../core/exceptions/app-error";
import { AuditRepository } from "../../audit/repository/audit.repository";
import { OnboardingRepository } from "../repository/onboarding.repository";
import { applicationLogger } from "../../../core/logger";

export class OnboardingService {
  private readonly onboardingRepository = new OnboardingRepository();
  private readonly auditRepository = new AuditRepository();

  async createFirstPlant(input: {
    tenantId: string;
    userId: string;
    plantName: string;
    address: string;
    state: string;
    district: string;
    mobile?: string;
    ipAddress?: string;
  }) {
    try {
      const result = await this.onboardingRepository.createFirstPlant(input);

      await this.auditRepository.createLog({
        tenantId: input.tenantId,
        userId: input.userId,
        action: "PLANT_CREATED",
        entityType: "plant",
        entityId: result.plant.id,
        ipAddress: input.ipAddress,
        newValue: result.plant
      });
      applicationLogger.businessEvent({
        module: "onboarding",
        action: "PLANT_CREATED",
        entityType: "plant",
        entityId: result.plant.id
      });

      return result;
    } catch (error) {
      if (error instanceof Error && error.message === "DUPLICATE_PLANT_NAME") {
        throw new AppError("Plant with this name already exists", 409, "PLANT_DUPLICATE_NAME");
      }
      throw error;
    }
  }

  async applyDefaultMasters(input: {
    tenantId: string;
    userId: string;
    useDefaultBrickSizes: boolean;
    useDefaultUnits: boolean;
    useDefaultMaterialTypes: boolean;
    useDefaultExpenseCategories: boolean;
    ipAddress?: string;
  }) {
    const onboarding = await this.onboardingRepository.applyDefaultMasters(input);

    await this.auditRepository.createLog({
      tenantId: input.tenantId,
      userId: input.userId,
      action: "ONBOARDING_MASTERS_COMPLETED",
      entityType: "onboarding_status",
      ipAddress: input.ipAddress,
      newValue: onboarding
    });
    applicationLogger.businessEvent({
      module: "onboarding",
      action: "DEFAULT_MASTERS_APPLIED",
      entityType: "onboarding_status"
    });

    return onboarding;
  }

  async getStatus(tenantId: string) {
    const status = await this.onboardingRepository.getOnboardingStatus(tenantId);
    if (!status) {
      throw new AppError("Onboarding status not found", 404, "ONBOARDING_NOT_FOUND");
    }
    return status;
  }
}
