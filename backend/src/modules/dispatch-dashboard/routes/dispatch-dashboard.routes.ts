import { Router } from "express";
import { jwtAuthMiddleware } from "../../auth/middleware/jwt-auth.middleware";
import { asyncHandler } from "../../../shared/utils/async-handler";
import { DispatchDashboardController } from "../controller/dispatch-dashboard.controller";

const router = Router();
const controller = new DispatchDashboardController();

router.get("/summary", jwtAuthMiddleware, asyncHandler(controller.summary));

export { router as dispatchDashboardRoutes };
