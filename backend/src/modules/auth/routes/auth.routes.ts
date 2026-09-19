import { Router } from "express";
import { asyncHandler } from "../../../shared/utils/async-handler";
import { validateRequest } from "../../../core/middleware/validate-request";
import {
  forgotPasswordRateLimiter,
  loginRateLimiter,
  refreshRateLimiter,
  registerRateLimiter,
  resetPasswordRateLimiter
} from "../../../core/middleware/rate-limit.middleware";
import { AuthController } from "../controller/auth.controller";
import {
  forgotPasswordSchema,
  loginSchema,
  logoutSchema,
  refreshSchema,
  registerSchema,
  resetPasswordSchema,
  sessionIdParamSchema,
  emptyAuthRequestSchema,
  setActivePlantSchema
} from "../validator/auth.validator";
import { jwtAuthMiddleware } from "../middleware/jwt-auth.middleware";

const router = Router();
const controller = new AuthController();

router.post("/register", registerRateLimiter, validateRequest(registerSchema), asyncHandler(controller.register));
router.post("/login", loginRateLimiter, validateRequest(loginSchema), asyncHandler(controller.login));
router.post("/forgot-password", forgotPasswordRateLimiter, validateRequest(forgotPasswordSchema), asyncHandler(controller.forgotPassword));
router.post("/reset-password", resetPasswordRateLimiter, validateRequest(resetPasswordSchema), asyncHandler(controller.resetPassword));
router.post("/logout", jwtAuthMiddleware, validateRequest(logoutSchema), asyncHandler(controller.logout));
router.get("/session/active-plant", jwtAuthMiddleware, validateRequest(emptyAuthRequestSchema), asyncHandler(controller.getActivePlant));
router.put("/session/active-plant", jwtAuthMiddleware, validateRequest(setActivePlantSchema), asyncHandler(controller.setActivePlant));
router.get("/sessions", jwtAuthMiddleware, validateRequest(emptyAuthRequestSchema), asyncHandler(controller.listSessions));
router.post("/sessions/revoke-others", jwtAuthMiddleware, validateRequest(emptyAuthRequestSchema), asyncHandler(controller.revokeOtherSessions));
router.post("/sessions/:id/revoke", jwtAuthMiddleware, validateRequest(sessionIdParamSchema), asyncHandler(controller.revokeSession));
router.post("/refresh", refreshRateLimiter, validateRequest(refreshSchema), asyncHandler(controller.refresh));

export { router as authRoutes };
