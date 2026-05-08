import { Router } from "express";
import { asyncHandler } from "../../../shared/utils/async-handler";
import { TenantController } from "../controller/tenant.controller";
import { jwtAuthMiddleware } from "../../auth/middleware/jwt-auth.middleware";

const router = Router();
const controller = new TenantController();

router.get("/me", jwtAuthMiddleware, asyncHandler(controller.getMyTenant));

export { router as tenantRoutes };