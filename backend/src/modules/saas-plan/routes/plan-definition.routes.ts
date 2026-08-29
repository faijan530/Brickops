import { Router } from "express";
import { validateRequest } from "../../../core/middleware/validate-request";
import { asyncHandler } from "../../../shared/utils/async-handler";
import { platformAdminAuthMiddleware } from "../../platform-admin-auth/middleware/platform-admin-auth.middleware";
import { requirePlatformRoles } from "../../platform-admin-auth/middleware/platform-admin-role.middleware";
import { PlanDefinitionController } from "../controller/plan-definition.controller";
import {
  planDefinitionReadSchema,
  planUsageRuntimeReadSchema,
  replacePlanEntitlementsSchema,
  replacePlanQuotasSchema,
  updatePlanUsageRuntimeSchema,
  validatePlanPublishSchema
} from "../validator/plan-definition.validator";

const router = Router();
const controller = new PlanDefinitionController();
router.use(platformAdminAuthMiddleware);
router.get("/runtime", requirePlatformRoles("SUPER_ADMIN", "SUPPORT_ADMIN"), validateRequest(planUsageRuntimeReadSchema), asyncHandler(controller.runtime));
router.put("/runtime", requirePlatformRoles("SUPER_ADMIN"), validateRequest(updatePlanUsageRuntimeSchema), asyncHandler(controller.updateRuntime));
router.get("/:planId/entitlements", requirePlatformRoles("SUPER_ADMIN", "SUPPORT_ADMIN"), validateRequest(planDefinitionReadSchema), asyncHandler(controller.getEntitlements));
router.put("/:planId/entitlements", requirePlatformRoles("SUPER_ADMIN"), validateRequest(replacePlanEntitlementsSchema), asyncHandler(controller.putEntitlements));
router.get("/:planId/quotas", requirePlatformRoles("SUPER_ADMIN", "SUPPORT_ADMIN"), validateRequest(planDefinitionReadSchema), asyncHandler(controller.getQuotas));
router.put("/:planId/quotas", requirePlatformRoles("SUPER_ADMIN"), validateRequest(replacePlanQuotasSchema), asyncHandler(controller.putQuotas));
router.get("/:planId/public-preview", requirePlatformRoles("SUPER_ADMIN", "SUPPORT_ADMIN"), validateRequest(planDefinitionReadSchema), asyncHandler(controller.preview));
router.post("/:planId/publish-validation", requirePlatformRoles("SUPER_ADMIN"), validateRequest(validatePlanPublishSchema), asyncHandler(controller.validatePublish));
export { router as planDefinitionRoutes };
