import { Router } from "express";
import { jwtAuthMiddleware } from "../../auth/middleware/jwt-auth.middleware";
import { requireRoles } from "../../rbac/middleware/role.middleware";
import { validateRequest } from "../../../core/middleware/validate-request";
import { asyncHandler } from "../../../shared/utils/async-handler";
import { MaterialPurchaseController } from "../controller/material-purchase.controller";
import { createMaterialPurchaseSchema, listMaterialPurchasesSchema, deleteMaterialPurchaseSchema } from "../validator/material-purchase.validator";
const router = Router();
const controller = new MaterialPurchaseController();
router.post("/", jwtAuthMiddleware, requireRoles("Owner", "Manager"), validateRequest(createMaterialPurchaseSchema), asyncHandler(controller.create));
router.get("/", jwtAuthMiddleware, validateRequest(listMaterialPurchasesSchema), asyncHandler(controller.list));
router.get("/:id", jwtAuthMiddleware, asyncHandler(controller.getById));
router.delete("/:id", jwtAuthMiddleware, requireRoles("Owner", "Manager"), validateRequest(deleteMaterialPurchaseSchema), asyncHandler(controller.delete));
export { router as materialPurchaseRoutes };

