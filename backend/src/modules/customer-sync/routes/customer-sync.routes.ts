import { Router } from "express";
import { asyncHandler } from "../../../shared/utils/async-handler";
import { jwtAuthMiddleware } from "../../auth/middleware/jwt-auth.middleware";
import { CustomerSyncController } from "../controller/customer-sync.controller";

const router = Router();
const controller = new CustomerSyncController();

router.get("/", jwtAuthMiddleware, asyncHandler(controller.snapshot));

export { router as customerSyncRoutes };
