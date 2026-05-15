import { Router } from "express";
import { DamageEntryController } from "../controller/damage-entry.controller";
import { jwtAuthMiddleware } from "../../auth/middleware/jwt-auth.middleware";
import { requireRoles } from "../../rbac/middleware/role.middleware";
import { asyncHandler } from "../../../shared/utils/async-handler";
import { validateRequest } from "../../../core/middleware/validate-request";
import { createDamageEntrySchema } from "../validator/damage-entry.validator";

const router = Router();
const controller = new DamageEntryController();

router.use(jwtAuthMiddleware);

router.post(
  "/",
  requireRoles("Owner", "Manager", "Supervisor"),
  validateRequest(createDamageEntrySchema),
  asyncHandler(controller.create)
);

export { router as damageEntryRoutes };
