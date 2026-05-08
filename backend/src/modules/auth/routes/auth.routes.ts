import { Router } from "express";
import { asyncHandler } from "../../../shared/utils/async-handler";
import { validateRequest } from "../../../core/middleware/validate-request";
import { AuthController } from "../controller/auth.controller";
import { loginSchema, logoutSchema, refreshSchema, registerSchema } from "../validator/auth.validator";
import { jwtAuthMiddleware } from "../middleware/jwt-auth.middleware";

const router = Router();
const controller = new AuthController();

router.post("/register", validateRequest(registerSchema), asyncHandler(controller.register));
router.post("/login", validateRequest(loginSchema), asyncHandler(controller.login));
router.post("/logout", jwtAuthMiddleware, validateRequest(logoutSchema), asyncHandler(controller.logout));
router.post("/refresh", validateRequest(refreshSchema), asyncHandler(controller.refresh));

export { router as authRoutes };