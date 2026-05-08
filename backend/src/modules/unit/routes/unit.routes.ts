import { Router } from "express";
import { validateRequest } from "../../../core/middleware/validate-request";
import { asyncHandler } from "../../../shared/utils/async-handler";
import { jwtAuthMiddleware } from "../../auth/middleware/jwt-auth.middleware";
import { requireRoles } from "../../rbac/middleware/role.middleware";
import { UnitController } from "../controller/unit.controller";
import { createUnitSchema, deleteUnitSchema, updateUnitSchema } from "../validator/unit.validator";

const router = Router();
const controller = new UnitController();

router.post("/", jwtAuthMiddleware, requireRoles("Owner", "Manager"), validateRequest(createUnitSchema), asyncHandler(controller.create));
router.get("/", jwtAuthMiddleware, asyncHandler(controller.list));
router.patch("/:id", jwtAuthMiddleware, requireRoles("Owner", "Manager"), validateRequest(updateUnitSchema), asyncHandler(controller.update));
router.delete("/:id", jwtAuthMiddleware, requireRoles("Owner", "Manager"), validateRequest(deleteUnitSchema), asyncHandler(controller.remove));

export { router as unitRoutes };
