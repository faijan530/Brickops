import { Router } from "express";
import { asyncHandler } from "../../../shared/utils/async-handler";
import { jwtAuthMiddleware } from "../../auth/middleware/jwt-auth.middleware";
import { TenantSubscriptionController } from "../controller/tenant-subscription.controller";

const router = Router();
const controller = new TenantSubscriptionController();

router.get("/plans/public", asyncHandler(controller.publicPlans));
router.get("/me", jwtAuthMiddleware, asyncHandler(controller.current));

export { router as tenantSubscriptionRoutes };
