import { Router } from "express";
import { LabourController } from "../controller/labour.controller";
import { jwtAuthMiddleware } from "../../auth/middleware/jwt-auth.middleware";
import { requireRoles } from "../../rbac/middleware/role.middleware";
import { asyncHandler } from "../../../shared/utils/async-handler";
import { validateRequest } from "../../../core/middleware/validate-request";
import { createLabourEntrySchema, labourSummarySchema, listLabourEntriesSchema } from "../validator/labour.validator";

const router = Router();
const controller = new LabourController();

router.use(jwtAuthMiddleware);

router.post(
  "/",
  requireRoles("Owner", "Manager", "Supervisor"),
  validateRequest(createLabourEntrySchema),
  asyncHandler(controller.create)
);

router.get(
  "/",
  requireRoles("Owner", "Manager", "Supervisor"),
  validateRequest(listLabourEntriesSchema),
  asyncHandler(controller.list)
);

router.get(
  "/summary",
  requireRoles("Owner", "Manager", "Supervisor"),
  validateRequest(labourSummarySchema),
  asyncHandler(controller.summary)
);

export { router as labourRoutes };
