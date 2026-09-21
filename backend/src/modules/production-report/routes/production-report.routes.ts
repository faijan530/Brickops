import { Router } from "express";
import { validateRequest } from "../../../core/middleware/validate-request";
import { asyncHandler } from "../../../shared/utils/async-handler";
import { jwtAuthMiddleware } from "../../auth/middleware/jwt-auth.middleware";
import { requireRoles } from "../../rbac/middleware/role.middleware";
import { ProductionReportController } from "../controller/production-report.controller";
import {
  productionHistoryFilterOptionsSchema,
  productionVarianceReportSchema
} from "../validator/production-report.validator";

const router = Router();
const controller = new ProductionReportController();

router.use(jwtAuthMiddleware);
router.use(requireRoles("Owner", "Manager", "Supervisor"));

router.get(
  "/history-filter-options",
  validateRequest(productionHistoryFilterOptionsSchema),
  asyncHandler(controller.historyFilterOptions)
);

router.get(
  "/direct-cost",
  validateRequest(productionVarianceReportSchema),
  asyncHandler(controller.directCost)
);

router.get(
  "/productivity",
  validateRequest(productionVarianceReportSchema),
  asyncHandler(controller.productivity)
);

router.get(
  "/variance",
  validateRequest(productionVarianceReportSchema),
  asyncHandler(controller.variance)
);

export { router as productionReportRoutes };
