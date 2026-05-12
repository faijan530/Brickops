import { Router } from "express";
import { jwtAuthMiddleware } from "../../auth/middleware/jwt-auth.middleware";
import { validateRequest } from "../../../core/middleware/validate-request";
import { asyncHandler } from "../../../shared/utils/async-handler";
import { InventorySyncController } from "../controller/inventory-sync.controller";
import { inventorySyncQuerySchema } from "../validator/inventory-sync.validator";

const router = Router();
const controller = new InventorySyncController();

router.get("/", jwtAuthMiddleware, validateRequest(inventorySyncQuerySchema), asyncHandler(controller.getSnapshot));

export { router as inventorySyncRoutes };
