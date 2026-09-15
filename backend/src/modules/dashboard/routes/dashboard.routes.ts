import { Router } from "express";
import { validateRequest } from "../../../core/middleware/validate-request";
import { asyncHandler } from "../../../shared/utils/async-handler";
import { jwtAuthMiddleware } from "../../auth/middleware/jwt-auth.middleware";
import { requireRoles } from "../../rbac/middleware/role.middleware";
import { DashboardController } from "../controller/dashboard.controller";
import { dashboardAlertsQuerySchema, dashboardAnalyticsQuerySchema, dashboardSummaryQuerySchema } from "../validator/dashboard.validator";

const router = Router();
const controller = new DashboardController();
const dashboardRoles = requireRoles("Owner", "Manager", "Supervisor", "Accountant");
const profitabilityRoles = requireRoles("Owner", "Manager", "Accountant");

router.get(
  "/summary",
  jwtAuthMiddleware,
  dashboardRoles,
  validateRequest(dashboardSummaryQuerySchema),
  asyncHandler(controller.summary)
);

router.get(
  "/alerts",
  jwtAuthMiddleware,
  dashboardRoles,
  validateRequest(dashboardAlertsQuerySchema),
  asyncHandler(controller.alerts)
);

router.get(
  "/overview",
  jwtAuthMiddleware,
  dashboardRoles,
  validateRequest(dashboardAnalyticsQuerySchema),
  asyncHandler(controller.overview)
);

router.get(
  "/trends",
  jwtAuthMiddleware,
  dashboardRoles,
  validateRequest(dashboardAnalyticsQuerySchema),
  asyncHandler(controller.trends)
);

router.get(
  "/action-items",
  jwtAuthMiddleware,
  dashboardRoles,
  validateRequest(dashboardAnalyticsQuerySchema),
  asyncHandler(controller.actionItems)
);

router.get(
  "/plant-comparison",
  jwtAuthMiddleware,
  dashboardRoles,
  validateRequest(dashboardAnalyticsQuerySchema),
  asyncHandler(controller.plantComparison)
);

router.get(
  "/profitability",
  jwtAuthMiddleware,
  profitabilityRoles,
  validateRequest(dashboardAnalyticsQuerySchema),
  asyncHandler(controller.profitability)
);

export { router as dashboardRoutes };
