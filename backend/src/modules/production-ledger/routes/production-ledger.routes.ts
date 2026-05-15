import { Router } from "express";
import { ProductionLedgerController } from "../controller/production-ledger.controller";
import { jwtAuthMiddleware } from "../../auth/middleware/jwt-auth.middleware";
import { requireRoles } from "../../rbac/middleware/role.middleware";
import { asyncHandler } from "../../../shared/utils/async-handler";
import { validateRequest } from "../../../core/middleware/validate-request";
import { createProductionLedgerAdjustmentSchema, listProductionLedgerSchema } from "../validator/production-ledger.validator";

const router = Router();
const controller = new ProductionLedgerController();

router.use(jwtAuthMiddleware);

router.get(
  "/",
  requireRoles("Owner", "Manager"),
  validateRequest(listProductionLedgerSchema),
  asyncHandler(controller.list)
);

router.post(
  "/adjustments",
  requireRoles("Owner", "Manager"),
  validateRequest(createProductionLedgerAdjustmentSchema),
  asyncHandler(controller.createAdjustment)
);

export { router as productionLedgerRoutes };
