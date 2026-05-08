import { Router } from "express";
import { validateRequest } from "../../../core/middleware/validate-request";
import { asyncHandler } from "../../../shared/utils/async-handler";
import { jwtAuthMiddleware } from "../../auth/middleware/jwt-auth.middleware";
import { requireRoles } from "../../rbac/middleware/role.middleware";
import { MaterialController } from "../controller/material.controller";
import { createMaterialSchema, deleteMaterialSchema, updateMaterialSchema } from "../validator/material.validator";

const router = Router();
const controller = new MaterialController();

router.post("/", jwtAuthMiddleware, requireRoles("Owner", "Manager"), validateRequest(createMaterialSchema), asyncHandler(controller.create));
router.get("/", jwtAuthMiddleware, asyncHandler(controller.list));
router.patch("/:id", jwtAuthMiddleware, requireRoles("Owner", "Manager"), validateRequest(updateMaterialSchema), asyncHandler(controller.update));
router.delete("/:id", jwtAuthMiddleware, requireRoles("Owner", "Manager"), validateRequest(deleteMaterialSchema), asyncHandler(controller.remove));

export { router as materialRoutes };
