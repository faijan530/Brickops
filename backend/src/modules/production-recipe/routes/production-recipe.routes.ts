import { Router } from "express";
import { asyncHandler } from "../../../shared/utils/async-handler";
import { validateRequest } from "../../../core/middleware/validate-request";
import { jwtAuthMiddleware } from "../../auth/middleware/jwt-auth.middleware";
import { requireRoles } from "../../rbac/middleware/role.middleware";
import { ProductionRecipeController } from "../controller/production-recipe.controller";
import {
  createProductionRecipeSchema,
  getProductionRecipeByIdSchema,
  listProductionRecipeSchema,
  updateProductionRecipeSchema
} from "../validator/production-recipe.validator";

const router = Router();
const controller = new ProductionRecipeController();

router.use(jwtAuthMiddleware);

router.get("/", requireRoles("Owner", "Manager", "Supervisor"), validateRequest(listProductionRecipeSchema), asyncHandler(controller.list));
router.get("/:id", requireRoles("Owner", "Manager", "Supervisor"), validateRequest(getProductionRecipeByIdSchema), asyncHandler(controller.findById));
router.post(
  "/",
  requireRoles("Owner", "Manager"),
  validateRequest(createProductionRecipeSchema),
  asyncHandler(controller.create)
);
router.patch(
  "/:id",
  requireRoles("Owner", "Manager"),
  validateRequest(updateProductionRecipeSchema),
  asyncHandler(controller.update)
);

export { router as productionRecipeRoutes };
