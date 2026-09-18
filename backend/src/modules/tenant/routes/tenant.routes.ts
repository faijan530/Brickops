import { Router } from "express";
import { asyncHandler } from "../../../shared/utils/async-handler";
import { validateRequest } from "../../../core/middleware/validate-request";
import { TenantController } from "../controller/tenant.controller";
import { jwtAuthMiddleware } from "../../auth/middleware/jwt-auth.middleware";
import { requireRoles } from "../../rbac/middleware/role.middleware";
import {
  getTenantProfileSchema,
  tenantLogoRequestSchema,
  updateTenantProfileSchema
} from "../validator/tenant.validator";

const router = Router();
const controller = new TenantController();

router.get(
  "/me/logo",
  jwtAuthMiddleware,
  validateRequest(getTenantProfileSchema),
  asyncHandler(controller.getMyLogo)
);
router.post(
  "/me/logo",
  jwtAuthMiddleware,
  requireRoles("Owner"),
  validateRequest(tenantLogoRequestSchema),
  asyncHandler(controller.uploadMyLogo)
);
router.delete(
  "/me/logo",
  jwtAuthMiddleware,
  requireRoles("Owner"),
  validateRequest(getTenantProfileSchema),
  asyncHandler(controller.removeMyLogo)
);

router.get(
  "/me/profile",
  jwtAuthMiddleware,
  validateRequest(getTenantProfileSchema),
  asyncHandler(controller.getMyProfile)
);
router.patch(
  "/me/profile",
  jwtAuthMiddleware,
  requireRoles("Owner"),
  validateRequest(updateTenantProfileSchema),
  asyncHandler(controller.updateMyProfile)
);
router.get("/me", jwtAuthMiddleware, asyncHandler(controller.getMyTenant));

export { router as tenantRoutes };
