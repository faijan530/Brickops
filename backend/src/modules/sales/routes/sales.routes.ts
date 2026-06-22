import { Router } from "express";
import { validateRequest } from "../../../core/middleware/validate-request";
import { asyncHandler } from "../../../shared/utils/async-handler";
import { jwtAuthMiddleware } from "../../auth/middleware/jwt-auth.middleware";
import { requireRoles } from "../../rbac/middleware/role.middleware";
import { SalesController } from "../controller/sales.controller";
import { cancelSaleSchema, createSaleSchema, exportSalesPdfSchema, getSaleByIdSchema, listSalesSchema } from "../validator/sales.validator";

const router = Router();
const controller = new SalesController();

router.post("/", jwtAuthMiddleware, requireRoles("Owner", "Manager"), validateRequest(createSaleSchema), asyncHandler(controller.create));
router.get("/", jwtAuthMiddleware, requireRoles("Owner", "Manager", "Supervisor"), validateRequest(listSalesSchema), asyncHandler(controller.list));
router.get("/export/pdf", jwtAuthMiddleware, requireRoles("Owner", "Manager", "Supervisor"), validateRequest(exportSalesPdfSchema), asyncHandler(controller.exportPdf));
router.get("/:id", jwtAuthMiddleware, requireRoles("Owner", "Manager", "Supervisor"), validateRequest(getSaleByIdSchema), asyncHandler(controller.getById));
router.post("/:id/cancel", jwtAuthMiddleware, requireRoles("Owner", "Manager"), validateRequest(cancelSaleSchema), asyncHandler(controller.cancel));

export { router as salesRoutes };
