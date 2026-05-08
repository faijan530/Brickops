import { Request, Response } from "express";
import { StatusCodes } from "http-status-codes";
import { successResponse } from "../../../shared/utils/api-response";
import { OnboardingService } from "../service/onboarding.service";

export class OnboardingController {
  private readonly onboardingService = new OnboardingService();

  createPlant = async (req: Request, res: Response): Promise<void> => {
    const result = await this.onboardingService.createFirstPlant({
      tenantId: req.auth!.tenantId,
      userId: req.auth!.userId,
      ...req.body,
      ipAddress: req.ip
    });

    successResponse(res, "First plant created", result, StatusCodes.CREATED);
  };

  completeDefaults = async (req: Request, res: Response): Promise<void> => {
    const onboarding = await this.onboardingService.applyDefaultMasters({
      tenantId: req.auth!.tenantId,
      userId: req.auth!.userId,
      ...req.body,
      ipAddress: req.ip
    });

    successResponse(res, "Initial setup completed", onboarding);
  };

  getStatus = async (req: Request, res: Response): Promise<void> => {
    const status = await this.onboardingService.getStatus(req.auth!.tenantId);
    successResponse(res, "Onboarding status fetched", status);
  };
}