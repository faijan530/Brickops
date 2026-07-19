import { Router } from "express";
import { StaffController } from "../controller/staff.controller";
import { jwtAuthMiddleware } from "../../auth/middleware/jwt-auth.middleware";
import { requireRoles } from "../../rbac/middleware/role.middleware";
import { validateRequest } from "../../../core/middleware/validate-request";
import { asyncHandler } from "../../../shared/utils/async-handler";
import {
  createStaffSchema,
  updateStaffSchema,
  toggleStatusSchema
} from "../validator/staff.validator";

const router = Router();
const controller = new StaffController();

router.use(jwtAuthMiddleware);
router.use(requireRoles("Owner"));

router.get("/", asyncHandler(controller.list));
router.post("/", validateRequest(createStaffSchema), asyncHandler(controller.create));
router.get("/options/roles", asyncHandler(controller.getOptionsRoles));
router.get("/options/plants", asyncHandler(controller.getOptionsPlants));
router.get("/:id", asyncHandler(controller.getById));
router.patch("/:id", validateRequest(updateStaffSchema), asyncHandler(controller.update));
router.patch("/:id/status", validateRequest(toggleStatusSchema), asyncHandler(controller.toggleStatus));

export { router as staffRoutes };
