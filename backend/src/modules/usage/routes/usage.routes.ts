import { NextFunction, Request, Response, Router } from "express";
import { AppError } from "../../../core/exceptions/app-error";
import { asyncHandler } from "../../../shared/utils/async-handler";
import { jwtAuthMiddleware } from "../../auth/middleware/jwt-auth.middleware";
import { platformAdminAuthMiddleware } from "../../platform-admin-auth/middleware/platform-admin-auth.middleware";
import { requirePlatformRoles } from "../../platform-admin-auth/middleware/platform-admin-role.middleware";
import { UsageController } from "../controller/usage.controller";
import { PlanUsageService } from "../service/plan-usage.service";

const controller = new UsageController();
const planUsage = new PlanUsageService();

function requireUsageOwner(req: Request, _res: Response, next: NextFunction) {
  if (req.auth?.roleName !== "Owner") {
    return next(new AppError("Owner access is required for plan and team usage", 403, "USAGE_OWNER_REQUIRED", {
      userMessage: "Only the account owner can view subscription usage and team activity."
    }));
  }
  next();
}

const tenantUsageRoutes = Router();
tenantUsageRoutes.use(jwtAuthMiddleware);
tenantUsageRoutes.use(requireUsageOwner);
tenantUsageRoutes.use(asyncHandler(async (_req: Request, _res: Response, next: NextFunction) => {
  await planUsage.assertTenantUsagePageEnabled();
  next();
}));
tenantUsageRoutes.get("/me", asyncHandler(controller.myUsage));
tenantUsageRoutes.get("/me/users", asyncHandler(controller.myUsers));

const platformUsageRoutes = Router();
platformUsageRoutes.use(platformAdminAuthMiddleware);
platformUsageRoutes.use(requirePlatformRoles("SUPER_ADMIN", "SUPPORT_ADMIN"));
platformUsageRoutes.get("/overview", asyncHandler(controller.overview));
platformUsageRoutes.get("/tenants", asyncHandler(controller.tenants));
platformUsageRoutes.get("/tenants/:tenantId", asyncHandler(controller.tenant));
platformUsageRoutes.get("/tenants/:tenantId/trend", asyncHandler(controller.trend));
platformUsageRoutes.get("/tenants/:tenantId/users", asyncHandler(controller.users));
platformUsageRoutes.get("/tenants/:tenantId/activity", asyncHandler(controller.activity));
platformUsageRoutes.get("/attention", asyncHandler(controller.attention));
platformUsageRoutes.get("/features", asyncHandler(controller.features));

export { tenantUsageRoutes, platformUsageRoutes };
