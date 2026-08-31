import { Router } from "express";
import { validateRequest } from "../../../core/middleware/validate-request";
import { asyncHandler } from "../../../shared/utils/async-handler";
import { jwtAuthMiddleware } from "../../auth/middleware/jwt-auth.middleware";
import { requireRoles } from "../../rbac/middleware/role.middleware";
import { GstSalesController } from "../controller/gst-sales.controller";
import { SalesController } from "../controller/sales.controller";
import {
  cancelSaleSchema,
  exportSalesPdfSchema,
  getSaleByIdSchema,
  listSaleMaterialsSchema,
  listSalesSchema,
  setSaleMaterialValuationSchema,
  updateSaleMaterialConfigSchema
} from "../validator/sales.validator";
import {
  gstCreateSaleSchema,
  gstItemProfileSchema,
  gstRegistrationSchema,
  gstSetupSchema,
  gstTaxPreviewSchema
} from "../validator/gst-sales.validator";

const router = Router();
const controller = new SalesController();
const gstController = new GstSalesController();

// GST V2 is authoritative for all newly-posted sales, including NON_GST sales.
router.post("/", jwtAuthMiddleware, requireRoles("Owner", "Manager"), validateRequest(gstCreateSaleSchema), asyncHandler(gstController.create));
router.get("/", jwtAuthMiddleware, requireRoles("Owner", "Manager", "Supervisor"), validateRequest(listSalesSchema), asyncHandler(controller.list));
router.get("/export/pdf", jwtAuthMiddleware, requireRoles("Owner", "Manager", "Supervisor"), validateRequest(exportSalesPdfSchema), asyncHandler(controller.exportPdf));

// Named GST routes MUST stay above /:id.
router.post("/tax-preview", jwtAuthMiddleware, requireRoles("Owner", "Manager"), validateRequest(gstTaxPreviewSchema), asyncHandler(gstController.taxPreview));
// Supervisors may view GST setup for billing/audit context, but only Owner/Manager may mutate it.
router.get("/gst/setup", jwtAuthMiddleware, requireRoles("Owner", "Manager", "Supervisor"), validateRequest(gstSetupSchema), asyncHandler(gstController.getSetup));
router.put("/gst/registration", jwtAuthMiddleware, requireRoles("Owner", "Manager"), validateRequest(gstRegistrationSchema), asyncHandler(gstController.upsertRegistration));
router.put("/gst/item-profile", jwtAuthMiddleware, requireRoles("Owner", "Manager"), validateRequest(gstItemProfileSchema), asyncHandler(gstController.upsertItemProfile));

// Keep named material routes before /:id so "materials" is never parsed as a sale UUID.
// Material options expose authoritative WAC/inventory valuation and are therefore limited
// to Owner/Manager, the same roles allowed to post a direct material sale.
router.get("/materials/options", jwtAuthMiddleware, requireRoles("Owner", "Manager"), validateRequest(listSaleMaterialsSchema), asyncHandler(controller.materialOptions));
router.patch("/materials/:materialId/config", jwtAuthMiddleware, requireRoles("Owner", "Manager"), validateRequest(updateSaleMaterialConfigSchema), asyncHandler(controller.updateMaterialConfig));
router.patch("/materials/:materialId/valuation-baseline", jwtAuthMiddleware, requireRoles("Owner", "Manager"), validateRequest(setSaleMaterialValuationSchema), asyncHandler(controller.setMaterialValuationBaseline));

router.get("/:id", jwtAuthMiddleware, requireRoles("Owner", "Manager", "Supervisor"), validateRequest(getSaleByIdSchema), asyncHandler(gstController.getById));
router.post("/:id/cancel", jwtAuthMiddleware, requireRoles("Owner", "Manager"), validateRequest(cancelSaleSchema), asyncHandler(controller.cancel));

export { router as salesRoutes };
