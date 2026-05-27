import { Router } from "express";
import { validateRequest } from "../../../core/middleware/validate-request";
import { asyncHandler } from "../../../shared/utils/async-handler";
import { jwtAuthMiddleware } from "../../auth/middleware/jwt-auth.middleware";
import { requireRoles } from "../../rbac/middleware/role.middleware";
import { AlertsController } from "../controller/alerts.controller";
import { getAlertsQuerySchema, resolveAlertSchema } from "../validator/alerts.validator";

const router = Router();
const controller = new AlertsController();

router.get("/", jwtAuthMiddleware, requireRoles("Owner", "Manager", "Supervisor", "Accountant"), validateRequest(getAlertsQuerySchema), asyncHandler(controller.list));
router.patch("/:id/resolve", jwtAuthMiddleware, requireRoles("Owner", "Manager", "Accountant"), validateRequest(resolveAlertSchema), asyncHandler(controller.resolve));

export { router as alertsRoutes };

