import { Router } from "express";
import { exportRateLimiter } from "../../../core/middleware/rate-limit.middleware";
import { validateRequest } from "../../../core/middleware/validate-request";
import { requireSubscriptionFeature } from "../../../core/subscription/subscription-feature.middleware";
import { asyncHandler } from "../../../shared/utils/async-handler";
import { jwtAuthMiddleware } from "../../auth/middleware/jwt-auth.middleware";
import { requireRoles } from "../../rbac/middleware/role.middleware";
import { reportExportQuerySchema } from "../../reports/validator/reports.validator";
import { ExportsController } from "../controller/exports.controller";

const router = Router();
const controller = new ExportsController();

router.get(
  "/pdf",
  jwtAuthMiddleware,
  exportRateLimiter,
  requireSubscriptionFeature("exports"),
  requireRoles("Owner", "Manager", "Accountant", "Supervisor"),
  validateRequest(reportExportQuerySchema),
  asyncHandler(controller.exportPdf)
);

export { router as exportsRoutes };
