import { Router } from "express";
import { validateRequest } from "../../../core/middleware/validate-request";
import { asyncHandler } from "../../../shared/utils/async-handler";
import { jwtAuthMiddleware } from "../../auth/middleware/jwt-auth.middleware";
import { requireRoles } from "../../rbac/middleware/role.middleware";
import { BrickController } from "../controller/brick.controller";
import { createBrickSchema, deleteBrickSchema, updateBrickSchema } from "../validator/brick.validator";

const router = Router();
const controller = new BrickController();

router.post("/", jwtAuthMiddleware, requireRoles("Owner", "Manager"), validateRequest(createBrickSchema), asyncHandler(controller.create));
router.get("/", jwtAuthMiddleware, asyncHandler(controller.list));
router.patch("/:id", jwtAuthMiddleware, requireRoles("Owner", "Manager"), validateRequest(updateBrickSchema), asyncHandler(controller.update));
router.delete("/:id", jwtAuthMiddleware, requireRoles("Owner", "Manager"), validateRequest(deleteBrickSchema), asyncHandler(controller.remove));

export { router as brickRoutes };
