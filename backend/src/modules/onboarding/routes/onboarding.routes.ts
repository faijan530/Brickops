import { Router } from "express";
import { asyncHandler } from "../../../shared/utils/async-handler";
import { validateRequest } from "../../../core/middleware/validate-request";
import { jwtAuthMiddleware } from "../../auth/middleware/jwt-auth.middleware";
import { OnboardingController } from "../controller/onboarding.controller";
import { createPlantOnboardingSchema, onboardingDefaultsSchema } from "../validator/onboarding.validator";

const router = Router();
const controller = new OnboardingController();

router.post("/plant", jwtAuthMiddleware, validateRequest(createPlantOnboardingSchema), asyncHandler(controller.createPlant));
router.post("/masters/defaults", jwtAuthMiddleware, validateRequest(onboardingDefaultsSchema), asyncHandler(controller.completeDefaults));
router.get("/status", jwtAuthMiddleware, asyncHandler(controller.getStatus));

export { router as onboardingRoutes };