import { Router } from "express";
import { validateRequest } from "../../../core/middleware/validate-request";
import { asyncHandler } from "../../../shared/utils/async-handler";
import { jwtAuthMiddleware } from "../../auth/middleware/jwt-auth.middleware";
import { requireRoles } from "../../rbac/middleware/role.middleware";
import { DispatchController } from "../controller/dispatch.controller";
import { createDispatchSchema, getDispatchByIdSchema, listDispatchesSchema, updateDispatchStatusSchema } from "../validator/dispatch.validator";

const router = Router();
const controller = new DispatchController();

router.post("/", jwtAuthMiddleware, requireRoles("Owner", "Manager"), validateRequest(createDispatchSchema), asyncHandler(controller.create));
router.get("/", jwtAuthMiddleware, requireRoles("Owner", "Manager", "Supervisor"), validateRequest(listDispatchesSchema), asyncHandler(controller.list));
router.get("/:id", jwtAuthMiddleware, requireRoles("Owner", "Manager", "Supervisor"), validateRequest(getDispatchByIdSchema), asyncHandler(controller.getById));
router.patch("/:id/status", jwtAuthMiddleware, requireRoles("Owner", "Manager"), validateRequest(updateDispatchStatusSchema), asyncHandler(controller.updateStatus));

export { router as dispatchRoutes };
