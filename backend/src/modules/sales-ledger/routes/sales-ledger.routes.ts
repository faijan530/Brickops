import { Router } from "express";
import { validateRequest } from "../../../core/middleware/validate-request";
import { asyncHandler } from "../../../shared/utils/async-handler";
import { jwtAuthMiddleware } from "../../auth/middleware/jwt-auth.middleware";
import { requireRoles } from "../../rbac/middleware/role.middleware";
import { SalesLedgerController } from "../controller/sales-ledger.controller";
import { listSalesLedgerSchema } from "../validator/sales-ledger.validator";

const router = Router();
const controller = new SalesLedgerController();

router.get("/:saleId", jwtAuthMiddleware, requireRoles("Owner", "Manager", "Supervisor"), validateRequest(listSalesLedgerSchema), asyncHandler(controller.listBySale));

export { router as salesLedgerRoutes };
