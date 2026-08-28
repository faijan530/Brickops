import { Router } from "express";
import { validateRequest } from "../../../core/middleware/validate-request";
import { asyncHandler } from "../../../shared/utils/async-handler";
import { platformAdminAuthMiddleware } from "../../platform-admin-auth/middleware/platform-admin-auth.middleware";
import { requirePlatformRoles } from "../../platform-admin-auth/middleware/platform-admin-role.middleware";
import { PlatformAdminController } from "../controller/platform-admin.controller";
import {
  listPlatformLeadsSchema,
  listPlatformTenantsSchema,
  platformDashboardSchema,
  platformTenantBusinessResetPreviewSchema,
  platformTenantBusinessResetSchema,
  platformTenantDeletionSchema,
  platformTenantDetailSchema,
  platformTenantLifecycleReasonSchema,
  platformTenantLifecycleSchema,
  updatePlatformLeadStatusSchema
} from "../validator/platform-admin.validator";

const router = Router();
const controller = new PlatformAdminController();

router.use(platformAdminAuthMiddleware, requirePlatformRoles("SUPER_ADMIN", "SUPPORT_ADMIN"));
router.get("/dashboard", validateRequest(platformDashboardSchema), asyncHandler(controller.dashboard));
router.get("/tenants", validateRequest(listPlatformTenantsSchema), asyncHandler(controller.tenants));
router.get("/tenants/:tenantId", validateRequest(platformTenantDetailSchema), asyncHandler(controller.tenantDetail));
router.get("/tenants/:tenantId/lifecycle", validateRequest(platformTenantLifecycleSchema), asyncHandler(controller.tenantLifecycle));
router.get(
  "/tenants/:tenantId/business-reset/preview",
  requirePlatformRoles("SUPER_ADMIN"),
  validateRequest(platformTenantBusinessResetPreviewSchema),
  asyncHandler(controller.tenantBusinessResetPreview)
);
router.post(
  "/tenants/:tenantId/business-reset",
  requirePlatformRoles("SUPER_ADMIN"),
  validateRequest(platformTenantBusinessResetSchema),
  asyncHandler(controller.tenantBusinessReset)
);
router.post("/tenants/:tenantId/suspend", requirePlatformRoles("SUPER_ADMIN"), validateRequest(platformTenantLifecycleReasonSchema), asyncHandler(controller.suspendTenant));
router.post("/tenants/:tenantId/reactivate", requirePlatformRoles("SUPER_ADMIN"), validateRequest(platformTenantLifecycleReasonSchema), asyncHandler(controller.reactivateTenant));
router.post("/tenants/:tenantId/deletion-schedule", requirePlatformRoles("SUPER_ADMIN"), validateRequest(platformTenantDeletionSchema), asyncHandler(controller.scheduleTenantDeletion));
router.post("/tenants/:tenantId/deletion-cancel", requirePlatformRoles("SUPER_ADMIN"), validateRequest(platformTenantLifecycleReasonSchema), asyncHandler(controller.cancelTenantDeletion));
router.post("/tenants/:tenantId/deletion-finalize", requirePlatformRoles("SUPER_ADMIN"), validateRequest(platformTenantDeletionSchema), asyncHandler(controller.finalizeTenantDeletion));
router.get("/leads", validateRequest(listPlatformLeadsSchema), asyncHandler(controller.leads));
router.patch("/leads/:leadId/status", requirePlatformRoles("SUPER_ADMIN"), validateRequest(updatePlatformLeadStatusSchema), asyncHandler(controller.updateLeadStatus));

export { router as platformAdminRoutes };
