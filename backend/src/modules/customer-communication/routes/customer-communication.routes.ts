import { Router } from "express";
import { validateRequest } from "../../../core/middleware/validate-request";
import { asyncHandler } from "../../../shared/utils/async-handler";
import { jwtAuthMiddleware } from "../../auth/middleware/jwt-auth.middleware";
import { requireRoles } from "../../rbac/middleware/role.middleware";
import { CustomerCommunicationController } from "../controller/customer-communication.controller";
import { reminderPreviewSchema, shareStartedSchema } from "../validator/customer-communication.validator";

const router = Router();
const controller = new CustomerCommunicationController();

router.post("/reminder-preview", jwtAuthMiddleware, requireRoles("Owner", "Manager", "Supervisor"), validateRequest(reminderPreviewSchema), asyncHandler(controller.reminderPreview));
router.post("/share-started", jwtAuthMiddleware, requireRoles("Owner", "Manager", "Supervisor"), validateRequest(shareStartedSchema), asyncHandler(controller.shareStarted));

export { router as customerCommunicationRoutes };
