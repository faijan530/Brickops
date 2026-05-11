import { Router } from "express";
import { asyncHandler } from "../../../shared/utils/async-handler";
import { jwtAuthMiddleware } from "../../auth/middleware/jwt-auth.middleware";
import { VendorSyncController } from "../controller/vendor-sync.controller";

const router = Router();
const controller = new VendorSyncController();

router.get("/", jwtAuthMiddleware, asyncHandler(controller.getSnapshot));

export { router as vendorSyncRoutes };
