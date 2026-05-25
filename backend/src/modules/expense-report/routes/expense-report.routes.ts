import { Router } from "express";
import { validateRequest } from "../../../core/middleware/validate-request";
import { asyncHandler } from "../../../shared/utils/async-handler";
import { jwtAuthMiddleware } from "../../auth/middleware/jwt-auth.middleware";
import { requireRoles } from "../../rbac/middleware/role.middleware";
import { ExpenseReportController } from "../controller/expense-report.controller";
import { expenseReportQuerySchema } from "../validator/expense-report.validator";

const router = Router();
const controller = new ExpenseReportController();

router.get("/daily", jwtAuthMiddleware, requireRoles("Owner", "Manager", "Supervisor"), validateRequest(expenseReportQuerySchema), asyncHandler(controller.daily));
router.get("/monthly", jwtAuthMiddleware, requireRoles("Owner", "Manager", "Supervisor"), validateRequest(expenseReportQuerySchema), asyncHandler(controller.monthly));
router.get("/plant-wise", jwtAuthMiddleware, requireRoles("Owner", "Manager", "Supervisor"), validateRequest(expenseReportQuerySchema), asyncHandler(controller.plantWise));

export { router as expenseReportRoutes };
