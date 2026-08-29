import { Router } from "express";
import { asyncHandler } from "../../../shared/utils/async-handler";
import { platformAdminAuthMiddleware } from "../../platform-admin-auth/middleware/platform-admin-auth.middleware";
import { requirePlatformRoles } from "../../platform-admin-auth/middleware/platform-admin-role.middleware";
import { PlanDefinitionController } from "../controller/plan-definition.controller";

const router = Router();
const controller = new PlanDefinitionController();
router.use(platformAdminAuthMiddleware);
router.get("/runtime", requirePlatformRoles("SUPER_ADMIN", "SUPPORT_ADMIN"), asyncHandler(controller.runtime));
router.put("/runtime", requirePlatformRoles("SUPER_ADMIN"), asyncHandler(controller.updateRuntime));
router.get("/:planId/entitlements", requirePlatformRoles("SUPER_ADMIN", "SUPPORT_ADMIN"), asyncHandler(controller.getEntitlements));
router.put("/:planId/entitlements", requirePlatformRoles("SUPER_ADMIN"), asyncHandler(controller.putEntitlements));
router.get("/:planId/quotas", requirePlatformRoles("SUPER_ADMIN", "SUPPORT_ADMIN"), asyncHandler(controller.getQuotas));
router.put("/:planId/quotas", requirePlatformRoles("SUPER_ADMIN"), asyncHandler(controller.putQuotas));
router.get("/:planId/public-preview", requirePlatformRoles("SUPER_ADMIN", "SUPPORT_ADMIN"), asyncHandler(controller.preview));
router.post("/:planId/publish-validation", requirePlatformRoles("SUPER_ADMIN"), asyncHandler(controller.validatePublish));
export { router as planDefinitionRoutes };
