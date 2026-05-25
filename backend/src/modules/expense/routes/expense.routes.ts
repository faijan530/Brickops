import { Router } from "express";
import { validateRequest } from "../../../core/middleware/validate-request";
import { asyncHandler } from "../../../shared/utils/async-handler";
import { jwtAuthMiddleware } from "../../auth/middleware/jwt-auth.middleware";
import { requireRoles } from "../../rbac/middleware/role.middleware";
import { ExpenseController } from "../controller/expense.controller";
import { createExpenseSchema, getExpenseByIdSchema, listExpensesSchema, updateExpenseSchema } from "../validator/expense.validator";

const router = Router();
const controller = new ExpenseController();

router.post("/", jwtAuthMiddleware, requireRoles("Owner", "Manager", "Supervisor"), validateRequest(createExpenseSchema), asyncHandler(controller.create));
router.get("/", jwtAuthMiddleware, requireRoles("Owner", "Manager", "Supervisor"), validateRequest(listExpensesSchema), asyncHandler(controller.list));
router.get("/:id", jwtAuthMiddleware, requireRoles("Owner", "Manager", "Supervisor"), validateRequest(getExpenseByIdSchema), asyncHandler(controller.getById));
router.patch("/:id", jwtAuthMiddleware, requireRoles("Owner", "Manager", "Supervisor"), validateRequest(updateExpenseSchema), asyncHandler(controller.update));

export { router as expenseRoutes };
