import { Router } from "express";
import { asyncHandler } from "../../../shared/utils/async-handler";
import { validateRequest } from "../../../core/middleware/validate-request";
import { PlantController } from "../controller/plant.controller";
import { createPlantSchema, setDefaultPlantSchema, updatePlantSchema } from "../validator/plant.validator";
import { jwtAuthMiddleware } from "../../auth/middleware/jwt-auth.middleware";
import { requireRoles } from "../../rbac/middleware/role.middleware";

const router = Router();
const controller = new PlantController();

router.post("/", jwtAuthMiddleware, requireRoles("Owner", "Manager"), validateRequest(createPlantSchema), asyncHandler(controller.createPlant));
router.get("/", jwtAuthMiddleware, asyncHandler(controller.listPlants));
router.patch("/:id", jwtAuthMiddleware, requireRoles("Owner", "Manager"), validateRequest(updatePlantSchema), asyncHandler(controller.updatePlant));
router.post("/:id/set-default", jwtAuthMiddleware, requireRoles("Owner"), validateRequest(setDefaultPlantSchema), asyncHandler(controller.setDefaultPlant));

export { router as plantRoutes };