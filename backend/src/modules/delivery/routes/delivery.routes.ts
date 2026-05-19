import { Router } from "express";
import { validateRequest } from "../../../core/middleware/validate-request";
import { asyncHandler } from "../../../shared/utils/async-handler";
import { jwtAuthMiddleware } from "../../auth/middleware/jwt-auth.middleware";
import { requireRoles } from "../../rbac/middleware/role.middleware";
import { DeliveryController } from "../controller/delivery.controller";
import { createDeliverySchema, getDeliveryByIdSchema, listDeliveriesSchema } from "../validator/delivery.validator";

const router = Router();
const controller = new DeliveryController();

router.post("/", jwtAuthMiddleware, requireRoles("Owner", "Manager"), validateRequest(createDeliverySchema), asyncHandler(controller.create));
router.get("/", jwtAuthMiddleware, requireRoles("Owner", "Manager", "Supervisor"), validateRequest(listDeliveriesSchema), asyncHandler(controller.list));
router.get("/:id", jwtAuthMiddleware, requireRoles("Owner", "Manager", "Supervisor"), validateRequest(getDeliveryByIdSchema), asyncHandler(controller.getById));

export { router as deliveryRoutes };
