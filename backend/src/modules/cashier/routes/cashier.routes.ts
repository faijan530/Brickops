import { Router } from "express";
import { validateRequest } from "../../../core/middleware/validate-request";
import { asyncHandler } from "../../../shared/utils/async-handler";
import { jwtAuthMiddleware } from "../../auth/middleware/jwt-auth.middleware";
import { requireRoles } from "../../rbac/middleware/role.middleware";
import { CashierController } from "../controller/cashier.controller";
import {
  createCashierSchema,
  updateCashierSchema,
  getCashierLedgerSchema,
  addCashierFundsSchema,
  createCashierHandoverSchema
} from "../validator/cashier.validator";

const router = Router();
const controller = new CashierController();

router.post(
  "/",
  jwtAuthMiddleware,
  requireRoles("Owner", "Manager"),
  validateRequest(createCashierSchema),
  asyncHandler(controller.create)
);

router.post(
  "/handovers",
  jwtAuthMiddleware,
  requireRoles("Owner", "Manager"),
  validateRequest(createCashierHandoverSchema),
  asyncHandler(controller.recordHandover)
);

router.get(
  "/",
  jwtAuthMiddleware,
  requireRoles("Owner", "Manager", "Supervisor", "Accountant"),
  asyncHandler(controller.list)
);

router.get(
  "/users",
  jwtAuthMiddleware,
  requireRoles("Owner", "Manager"),
  asyncHandler(controller.listUsers)
);

router.post(
  "/:id/funds",
  jwtAuthMiddleware,
  requireRoles("Owner", "Manager"),
  validateRequest(addCashierFundsSchema),
  asyncHandler(controller.addFunds)
);

router.patch(
  "/:id",
  jwtAuthMiddleware,
  requireRoles("Owner", "Manager"),
  validateRequest(updateCashierSchema),
  asyncHandler(controller.update)
);

router.get(
  "/:id/summary",
  jwtAuthMiddleware,
  requireRoles("Owner", "Manager", "Supervisor", "Accountant"),
  asyncHandler(controller.getSummary)
);

router.get(
  "/:id/ledger",
  jwtAuthMiddleware,
  requireRoles("Owner", "Manager", "Supervisor", "Accountant"),
  validateRequest(getCashierLedgerSchema),
  asyncHandler(controller.getLedger)
);

export { router as cashierRoutes };
