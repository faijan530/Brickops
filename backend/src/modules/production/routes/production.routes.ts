import { Router } from "express";
import { ProductionController } from "../controller/production.controller";
import { jwtAuthMiddleware } from "../../auth/middleware/jwt-auth.middleware";
import { requireRoles } from "../../rbac/middleware/role.middleware";
import { asyncHandler } from "../../../shared/utils/async-handler";
import { validateRequest } from "../../../core/middleware/validate-request";
import { createProductionSchema, listProductionsSchema, productionCostPreviewSchema, reverseProductionSchema } from "../validator/production.validator";

const router = Router();
const controller = new ProductionController();

router.use(jwtAuthMiddleware);

router.post(
  "/",
  requireRoles("Owner", "Manager", "Supervisor"),
  validateRequest(createProductionSchema),
  asyncHandler(controller.create)
);

router.get(
  "/",
  requireRoles("Owner", "Manager", "Supervisor"),
  validateRequest(listProductionsSchema),
  asyncHandler(controller.list)
);

router.post(
  "/cost-preview",
  requireRoles("Owner", "Manager", "Supervisor"),
  validateRequest(productionCostPreviewSchema),
  asyncHandler(controller.previewCost)
);

router.post(
  "/:id/reverse",
  requireRoles("Owner", "Manager"),
  validateRequest(reverseProductionSchema),
  asyncHandler(controller.reverse)
);

router.get(
  "/:id/cost",
  requireRoles("Owner", "Manager", "Supervisor"),
  asyncHandler(controller.getCost)
);

router.get(
  "/:id",
  requireRoles("Owner", "Manager", "Supervisor"),
  asyncHandler(controller.findById)
);

export { router as productionRoutes };
