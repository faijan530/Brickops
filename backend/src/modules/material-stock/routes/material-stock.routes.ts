import { Router } from "express";
import { jwtAuthMiddleware } from "../../auth/middleware/jwt-auth.middleware";
import { validateRequest } from "../../../core/middleware/validate-request";
import { asyncHandler } from "../../../shared/utils/async-handler";
import { requireRoles } from "../../rbac/middleware/role.middleware";
import { MaterialStockController } from "../controller/material-stock.controller";
import { listMaterialStockSchema, updateLowStockThresholdSchema, updateMaterialRateSchema } from "../validator/material-stock.validator";

const router = Router();
const controller = new MaterialStockController();

router.get("/", jwtAuthMiddleware, validateRequest(listMaterialStockSchema), asyncHandler(controller.list));
router.get("/summary", jwtAuthMiddleware, validateRequest(listMaterialStockSchema), asyncHandler(controller.summary));
router.patch(
  "/:id/threshold",
  jwtAuthMiddleware,
  requireRoles("Owner", "Manager"),
  validateRequest(updateLowStockThresholdSchema),
  asyncHandler(controller.updateThreshold)
);
router.post(
  "/:id/rate",
  jwtAuthMiddleware,
  requireRoles("Owner", "Manager"),
  validateRequest(updateMaterialRateSchema),
  asyncHandler(controller.updateRate)
);

export { router as materialStockRoutes };

