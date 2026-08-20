import { Router } from "express";
import { validateRequest } from "../../../core/middleware/validate-request";
import { asyncHandler } from "../../../shared/utils/async-handler";
import { platformAdminAuthMiddleware } from "../../platform-admin-auth/middleware/platform-admin-auth.middleware";
import { requirePlatformRoles } from "../../platform-admin-auth/middleware/platform-admin-role.middleware";
import { SaasPlanController } from "../controller/saas-plan.controller";
import {
  createSaasPlanSchema,
  createSaasPriceVersionSchema,
  deleteSaasPlanSchema,
  getSaasPlanPublicFeaturesSchema,
  listSaasPlansSchema,
  planStatusSchema,
  setSaasPlanPublicFeaturesSchema,
  updateSaasPlanSchema
} from "../validator/saas-plan.validator";

const router = Router();
const controller = new SaasPlanController();

router.use(platformAdminAuthMiddleware);
router.get("/", requirePlatformRoles("SUPER_ADMIN", "SUPPORT_ADMIN"), validateRequest(listSaasPlansSchema), asyncHandler(controller.list));
router.post("/", requirePlatformRoles("SUPER_ADMIN"), validateRequest(createSaasPlanSchema), asyncHandler(controller.create));
router.patch("/:planId", requirePlatformRoles("SUPER_ADMIN"), validateRequest(updateSaasPlanSchema), asyncHandler(controller.update));
router.get("/:planId/public-features", requirePlatformRoles("SUPER_ADMIN", "SUPPORT_ADMIN"), validateRequest(getSaasPlanPublicFeaturesSchema), asyncHandler(controller.getPublicFeatures));
router.put("/:planId/public-features", requirePlatformRoles("SUPER_ADMIN"), validateRequest(setSaasPlanPublicFeaturesSchema), asyncHandler(controller.setPublicFeatures));
router.post("/:planId/prices", requirePlatformRoles("SUPER_ADMIN"), validateRequest(createSaasPriceVersionSchema), asyncHandler(controller.createPriceVersion));
router.post("/:planId/activate", requirePlatformRoles("SUPER_ADMIN"), validateRequest(planStatusSchema), asyncHandler(controller.activate));
router.post("/:planId/deactivate", requirePlatformRoles("SUPER_ADMIN"), validateRequest(planStatusSchema), asyncHandler(controller.deactivate));
router.delete("/:planId", requirePlatformRoles("SUPER_ADMIN"), validateRequest(deleteSaasPlanSchema), asyncHandler(controller.delete));

export { router as saasPlanRoutes };
