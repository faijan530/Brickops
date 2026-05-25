import { Router } from "express";
import { asyncHandler } from "../../../shared/utils/async-handler";
import { jwtAuthMiddleware } from "../../auth/middleware/jwt-auth.middleware";
import { requireRoles } from "../../rbac/middleware/role.middleware";
import { ExpenseSyncController } from "../controller/expense-sync.controller";

const router = Router();
const controller = new ExpenseSyncController();

router.get("/", jwtAuthMiddleware, requireRoles("Owner", "Manager", "Supervisor"), asyncHandler(controller.snapshot));

export { router as expenseSyncRoutes };
