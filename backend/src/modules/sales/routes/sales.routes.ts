import { Router } from "express";
import { validateRequest } from "../../../core/middleware/validate-request";
import { asyncHandler } from "../../../shared/utils/async-handler";
import { jwtAuthMiddleware } from "../../auth/middleware/jwt-auth.middleware";
import { requireRoles } from "../../rbac/middleware/role.middleware";
import { SalesController } from "../controller/sales.controller";
import { createSaleSchema, getSaleByIdSchema, listSalesSchema, updateSaleStatusSchema } from "../validator/sales.validator";

const router = Router();
const controller = new SalesController();

router.post("/", jwtAuthMiddleware, requireRoles("Owner", "Manager"), validateRequest(createSaleSchema), asyncHandler(controller.create));
router.get("/", jwtAuthMiddleware, requireRoles("Owner", "Manager", "Supervisor"), validateRequest(listSalesSchema), asyncHandler(controller.list));
router.get("/:id", jwtAuthMiddleware, requireRoles("Owner", "Manager", "Supervisor"), validateRequest(getSaleByIdSchema), asyncHandler(controller.getById));
router.patch("/:id/status", jwtAuthMiddleware, requireRoles("Owner", "Manager"), validateRequest(updateSaleStatusSchema), asyncHandler(controller.updateStatus));

export { router as salesRoutes };
