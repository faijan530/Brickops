import { Router } from "express";
import { requireSubscriptionFeature } from "../../../core/subscription/subscription-feature.middleware";
import { asyncHandler } from "../../../shared/utils/async-handler";
import { jwtAuthMiddleware } from "../../auth/middleware/jwt-auth.middleware";
import { requireRoles } from "../../rbac/middleware/role.middleware";
import { DashboardSyncController } from "../controller/dashboard-sync.controller";

const router = Router();
const controller = new DashboardSyncController();

router.get("/", jwtAuthMiddleware, requireSubscriptionFeature("offlinePwa"), requireRoles("Owner", "Manager", "Supervisor", "Accountant"), asyncHandler(controller.getSnapshot));

export { router as dashboardSyncRoutes };
