import { Router } from "express";
import { validateRequest } from "../../../core/middleware/validate-request";
import { asyncHandler } from "../../../shared/utils/async-handler";
import { jwtAuthMiddleware } from "../../auth/middleware/jwt-auth.middleware";
import { requireRoles } from "../../rbac/middleware/role.middleware";
import { ExpenseDashboardController } from "../controller/expense-dashboard.controller";
import { expenseDashboardQuerySchema } from "../validator/expense-dashboard.validator";

const router = Router();
const controller = new ExpenseDashboardController();

router.get("/", jwtAuthMiddleware, requireRoles("Owner", "Manager", "Supervisor"), validateRequest(expenseDashboardQuerySchema), asyncHandler(controller.getSummary));

export { router as expenseDashboardRoutes };
