import { Router } from "express";
import { FinishedStockController } from "../controller/finished-stock.controller";
import { jwtAuthMiddleware } from "../../auth/middleware/jwt-auth.middleware";
import { requireRoles } from "../../rbac/middleware/role.middleware";
import { asyncHandler } from "../../../shared/utils/async-handler";
import { validateRequest } from "../../../core/middleware/validate-request";
import { availabilityFinishedStockSchema, listFinishedStockSchema, summaryFinishedStockSchema } from "../validator/finished-stock.validator";

const router = Router();
const controller = new FinishedStockController();

router.use(jwtAuthMiddleware);

router.get(
  "/",
  requireRoles("Owner", "Manager", "Supervisor"),
  validateRequest(listFinishedStockSchema),
  asyncHandler(controller.list)
);

router.get(
  "/summary",
  requireRoles("Owner", "Manager", "Supervisor"),
  validateRequest(summaryFinishedStockSchema),
  asyncHandler(controller.getSummary)
);

router.get(
  "/availability",
  requireRoles("Owner", "Manager", "Supervisor"),
  validateRequest(availabilityFinishedStockSchema),
  asyncHandler(controller.getAvailability)
);

export { router as finishedStockRoutes };
