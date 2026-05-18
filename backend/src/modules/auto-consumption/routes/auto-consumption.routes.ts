import { Router } from "express";
import { jwtAuthMiddleware } from "../../auth/middleware/jwt-auth.middleware";
import { requireRoles } from "../../rbac/middleware/role.middleware";
import { validateRequest } from "../../../core/middleware/validate-request";
import { asyncHandler } from "../../../shared/utils/async-handler";
import { AutoConsumptionController } from "../controller/auto-consumption.controller";
import { calculateAutoConsumptionSchema } from "../validator/auto-consumption.validator";

const router = Router();
const controller = new AutoConsumptionController();

router.use(jwtAuthMiddleware);

router.post(
  "/calculate",
  requireRoles("Owner", "Manager", "Supervisor"),
  validateRequest(calculateAutoConsumptionSchema),
  asyncHandler(controller.calculate)
);

export { router as autoConsumptionRoutes };
