import { Router } from "express";
import { asyncHandler } from "../../../shared/utils/async-handler";
import { validateRequest } from "../../../core/middleware/validate-request";
import { loginRateLimiter, refreshRateLimiter, registerRateLimiter } from "../../../core/middleware/rate-limit.middleware";
import { AuthController } from "../controller/auth.controller";
import { loginSchema, logoutSchema, refreshSchema, registerSchema } from "../validator/auth.validator";
import { jwtAuthMiddleware } from "../middleware/jwt-auth.middleware";

const router = Router();
const controller = new AuthController();

router.post("/register", registerRateLimiter, validateRequest(registerSchema), asyncHandler(controller.register));
router.post("/login", loginRateLimiter, validateRequest(loginSchema), asyncHandler(controller.login));
router.post("/logout", jwtAuthMiddleware, validateRequest(logoutSchema), asyncHandler(controller.logout));
router.post("/refresh", refreshRateLimiter, validateRequest(refreshSchema), asyncHandler(controller.refresh));

export { router as authRoutes };
