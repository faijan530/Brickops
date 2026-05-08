import { Router } from "express";
import { asyncHandler } from "../../../shared/utils/async-handler";
import { validateRequest } from "../../../core/middleware/validate-request";
import { TenantController } from "../controller/tenant.controller";
import { createTenantSchema } from "../validator/tenant.validator";
import { jwtAuthMiddleware } from "../../auth/middleware/jwt-auth.middleware";

const router = Router();
const controller = new TenantController();

router.post("/", validateRequest(createTenantSchema), asyncHandler(controller.createTenant));
router.get("/me", jwtAuthMiddleware, asyncHandler(controller.getMyTenant));

export { router as tenantRoutes };