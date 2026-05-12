import { Router } from "express";
import { jwtAuthMiddleware } from "../../auth/middleware/jwt-auth.middleware";
import { validateRequest } from "../../../core/middleware/validate-request";
import { asyncHandler } from "../../../shared/utils/async-handler";
import { LowStockController } from "../controller/low-stock.controller";
import { listLowStockSchema } from "../validator/low-stock.validator";

const router = Router();
const controller = new LowStockController();

router.get("/", jwtAuthMiddleware, validateRequest(listLowStockSchema), asyncHandler(controller.list));

export { router as lowStockRoutes };

