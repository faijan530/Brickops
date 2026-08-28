import { Router } from "express";
import { validateRequest } from "../../../core/middleware/validate-request";
import { asyncHandler } from "../../../shared/utils/async-handler";
import { jwtAuthMiddleware } from "../../auth/middleware/jwt-auth.middleware";
import { requireRoles } from "../../rbac/middleware/role.middleware";
import { SalesController } from "../controller/sales.controller";
import {
  cancelSaleSchema,
  createSaleSchema,
  exportSalesPdfSchema,
  getSaleByIdSchema,
  listSaleMaterialsSchema,
  listSalesSchema,
  setSaleMaterialValuationSchema,
  updateSaleMaterialConfigSchema
} from "../validator/sales.validator";

const router = Router();
const controller = new SalesController();

router.post("/", jwtAuthMiddleware, requireRoles("Owner", "Manager"), validateRequest(createSaleSchema), asyncHandler(controller.create));
router.get("/", jwtAuthMiddleware, requireRoles("Owner", "Manager", "Supervisor"), validateRequest(listSalesSchema), asyncHandler(controller.list));
router.get("/export/pdf", jwtAuthMiddleware, requireRoles("Owner", "Manager", "Supervisor"), validateRequest(exportSalesPdfSchema), asyncHandler(controller.exportPdf));

// Keep named material routes before /:id so "materials" is never parsed as a sale UUID.
// Material options expose authoritative WAC/inventory valuation and are therefore limited
// to Owner/Manager, the same roles allowed to post a direct material sale.
router.get("/materials/options", jwtAuthMiddleware, requireRoles("Owner", "Manager"), validateRequest(listSaleMaterialsSchema), asyncHandler(controller.materialOptions));
router.patch("/materials/:materialId/config", jwtAuthMiddleware, requireRoles("Owner", "Manager"), validateRequest(updateSaleMaterialConfigSchema), asyncHandler(controller.updateMaterialConfig));
router.patch("/materials/:materialId/valuation-baseline", jwtAuthMiddleware, requireRoles("Owner", "Manager"), validateRequest(setSaleMaterialValuationSchema), asyncHandler(controller.setMaterialValuationBaseline));

router.get("/:id", jwtAuthMiddleware, requireRoles("Owner", "Manager", "Supervisor"), validateRequest(getSaleByIdSchema), asyncHandler(controller.getById));
router.post("/:id/cancel", jwtAuthMiddleware, requireRoles("Owner", "Manager"), validateRequest(cancelSaleSchema), asyncHandler(controller.cancel));

export { router as salesRoutes };
