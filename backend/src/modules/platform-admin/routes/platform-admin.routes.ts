import { Router } from "express";
import { validateRequest } from "../../../core/middleware/validate-request";
import { asyncHandler } from "../../../shared/utils/async-handler";
import { platformAdminAuthMiddleware } from "../../platform-admin-auth/middleware/platform-admin-auth.middleware";
import { requirePlatformRoles } from "../../platform-admin-auth/middleware/platform-admin-role.middleware";
import { PlatformAdminController } from "../controller/platform-admin.controller";
import { listPlatformTenantsSchema, platformDashboardSchema, platformTenantDetailSchema } from "../validator/platform-admin.validator";

const router = Router();
const controller = new PlatformAdminController();
router.use(platformAdminAuthMiddleware, requirePlatformRoles("SUPER_ADMIN", "SUPPORT_ADMIN"));
router.get("/dashboard", validateRequest(platformDashboardSchema), asyncHandler(controller.dashboard));
router.get("/tenants", validateRequest(listPlatformTenantsSchema), asyncHandler(controller.tenants));
router.get("/tenants/:tenantId", validateRequest(platformTenantDetailSchema), asyncHandler(controller.tenantDetail));
export { router as platformAdminRoutes };
