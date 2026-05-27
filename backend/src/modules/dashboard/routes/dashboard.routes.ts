import { Router } from "express";
import { validateRequest } from "../../../core/middleware/validate-request";
import { asyncHandler } from "../../../shared/utils/async-handler";
import { jwtAuthMiddleware } from "../../auth/middleware/jwt-auth.middleware";
import { requireRoles } from "../../rbac/middleware/role.middleware";
import { DashboardController } from "../controller/dashboard.controller";
import { dashboardAlertsQuerySchema, dashboardSummaryQuerySchema } from "../validator/dashboard.validator";

const router = Router();
const controller = new DashboardController();

router.get(
  "/summary",
  jwtAuthMiddleware,
  requireRoles("Owner", "Manager", "Supervisor", "Accountant"),
  validateRequest(dashboardSummaryQuerySchema),
  asyncHandler(controller.summary)
);

router.get(
  "/alerts",
  jwtAuthMiddleware,
  requireRoles("Owner", "Manager", "Supervisor", "Accountant"),
  validateRequest(dashboardAlertsQuerySchema),
  asyncHandler(controller.alerts)
);

export { router as dashboardRoutes };

