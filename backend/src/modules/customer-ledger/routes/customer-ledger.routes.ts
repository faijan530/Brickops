import { Router } from "express";
import { validateRequest } from "../../../core/middleware/validate-request";
import { asyncHandler } from "../../../shared/utils/async-handler";
import { jwtAuthMiddleware } from "../../auth/middleware/jwt-auth.middleware";
import { requireRoles } from "../../rbac/middleware/role.middleware";
import { CustomerLedgerController } from "../controller/customer-ledger.controller";
import { createCustomerAdjustmentSchema, createCustomerSaleSchema, getCustomerLedgerDetailSchema, listCustomerLedgerSchema } from "../validator/customer-ledger.validator";

const router = Router();
const controller = new CustomerLedgerController();

router.get("/:customerId", jwtAuthMiddleware, requireRoles("Owner", "Manager", "Supervisor"), validateRequest(listCustomerLedgerSchema), asyncHandler(controller.listByCustomer));
router.get("/:customerId/:ledgerId", jwtAuthMiddleware, requireRoles("Owner", "Manager", "Supervisor"), validateRequest(getCustomerLedgerDetailSchema), asyncHandler(controller.getById));
router.post("/adjustments", jwtAuthMiddleware, requireRoles("Owner", "Manager"), validateRequest(createCustomerAdjustmentSchema), asyncHandler(controller.createAdjustment));
router.post("/sales", jwtAuthMiddleware, requireRoles("Owner", "Manager"), validateRequest(createCustomerSaleSchema), asyncHandler(controller.createSale));

export { router as customerLedgerRoutes };
