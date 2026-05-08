import { Router } from "express";
import { validateRequest } from "../../../core/middleware/validate-request";
import { asyncHandler } from "../../../shared/utils/async-handler";
import { jwtAuthMiddleware } from "../../auth/middleware/jwt-auth.middleware";
import { requireRoles } from "../../rbac/middleware/role.middleware";
import { ExpenseCategoryController } from "../controller/expense-category.controller";
import { createExpenseCategorySchema, deleteExpenseCategorySchema, updateExpenseCategorySchema } from "../validator/expense-category.validator";

const router = Router();
const controller = new ExpenseCategoryController();

router.post("/", jwtAuthMiddleware, requireRoles("Owner", "Manager"), validateRequest(createExpenseCategorySchema), asyncHandler(controller.create));
router.get("/", jwtAuthMiddleware, asyncHandler(controller.list));
router.patch("/:id", jwtAuthMiddleware, requireRoles("Owner", "Manager"), validateRequest(updateExpenseCategorySchema), asyncHandler(controller.update));
router.delete("/:id", jwtAuthMiddleware, requireRoles("Owner", "Manager"), validateRequest(deleteExpenseCategorySchema), asyncHandler(controller.remove));

export { router as expenseCategoryRoutes };
