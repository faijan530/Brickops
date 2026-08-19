import { Router } from "express";
import rateLimit from "express-rate-limit";
import { config } from "../../../core/config";
import { AppError } from "../../../core/exceptions/app-error";
import { validateRequest } from "../../../core/middleware/validate-request";
import { asyncHandler } from "../../../shared/utils/async-handler";
import { PlatformAdminAuthController } from "../controller/platform-admin-auth.controller";
import { platformAdminAuthMiddleware } from "../middleware/platform-admin-auth.middleware";
import {
  platformAdminLoginSchema,
  platformAdminLogoutSchema,
  platformAdminMfaVerifySchema,
  platformAdminRefreshSchema
} from "../validator/platform-admin-auth.validator";

const router = Router();
const controller = new PlatformAdminAuthController();
const isAutomatedTestRun = config.NODE_ENV === "test" || (process.env.npm_lifecycle_event ?? "").startsWith("test:");
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: isAutomatedTestRun ? 100000 : 10,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, _res, next) => next(new AppError("Too many platform authentication attempts", 429, "PLATFORM_AUTH_RATE_LIMITED"))
});

router.post("/login", limiter, validateRequest(platformAdminLoginSchema), asyncHandler(controller.login));
router.post("/mfa/verify", limiter, validateRequest(platformAdminMfaVerifySchema), asyncHandler(controller.verifyMfa));
router.post("/refresh", validateRequest(platformAdminRefreshSchema), asyncHandler(controller.refresh));
router.post("/logout", platformAdminAuthMiddleware, validateRequest(platformAdminLogoutSchema), asyncHandler(controller.logout));

export { router as platformAdminAuthRoutes };
