import { Router } from "express";
import { jwtAuthMiddleware } from "../../auth/middleware/jwt-auth.middleware";
import { requireRoles } from "../../rbac/middleware/role.middleware";
import { validateRequest } from "../../../core/middleware/validate-request";
import { asyncHandler } from "../../../shared/utils/async-handler";
import { createMaterialAdjustmentSchema } from "../validator/material-adjustment.validator";
import { MaterialAdjustmentController } from "../controller/material-adjustment.controller";
const router = Router(); const controller = new MaterialAdjustmentController();
router.post("/", jwtAuthMiddleware, requireRoles("Owner", "Manager"), validateRequest(createMaterialAdjustmentSchema), asyncHandler(controller.create));
export { router as materialAdjustmentRoutes };

