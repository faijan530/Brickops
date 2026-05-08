import { Router } from "express";
import { asyncHandler } from "../../../shared/utils/async-handler";
import { jwtAuthMiddleware } from "../../auth/middleware/jwt-auth.middleware";
import { MasterSyncController } from "../controller/master-sync.controller";

const router = Router();
const controller = new MasterSyncController();

router.get("/", jwtAuthMiddleware, asyncHandler(controller.getSnapshot));
router.get("/version", jwtAuthMiddleware, asyncHandler(controller.getVersion));

export { router as masterSyncRoutes };
