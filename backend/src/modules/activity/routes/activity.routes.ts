import { Router } from "express";
import { validateRequest } from "../../../core/middleware/validate-request";
import { asyncHandler } from "../../../shared/utils/async-handler";
import { jwtAuthMiddleware } from "../../auth/middleware/jwt-auth.middleware";
import { requireRoles } from "../../rbac/middleware/role.middleware";
import { ActivityController } from "../controller/activity.controller";
import { activityListQuerySchema } from "../validator/activity.validator";

const router = Router();
const controller = new ActivityController();
const activityRoles = requireRoles("Owner", "Manager", "Supervisor", "Accountant");

router.get(
  "/actors",
  jwtAuthMiddleware,
  activityRoles,
  validateRequest(activityListQuerySchema),
  asyncHandler(controller.actors)
);

router.get(
  "/",
  jwtAuthMiddleware,
  activityRoles,
  validateRequest(activityListQuerySchema),
  asyncHandler(controller.list)
);

export { router as activityRoutes };
