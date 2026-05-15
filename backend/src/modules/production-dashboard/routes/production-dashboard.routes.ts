import { Router } from "express";
import { jwtAuthMiddleware } from "../../auth/middleware/jwt-auth.middleware";
import { requireRoles } from "../../rbac/middleware/role.middleware";
import { asyncHandler } from "../../../shared/utils/async-handler";
import { validateRequest } from "../../../core/middleware/validate-request";
import { ProductionDashboardController } from "../controller/production-dashboard.controller";
import { getProductionDashboardSummarySchema } from "../validator/production-dashboard.validator";

const router = Router();
const controller = new ProductionDashboardController();

router.use(jwtAuthMiddleware);

router.get(
  "/summary",
  requireRoles("Owner", "Manager", "Supervisor"),
  validateRequest(getProductionDashboardSummarySchema),
  asyncHandler(controller.getSummary)
);

export { router as productionDashboardRoutes };
