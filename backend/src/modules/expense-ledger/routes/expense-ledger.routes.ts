import { Router } from "express";
import { validateRequest } from "../../../core/middleware/validate-request";
import { asyncHandler } from "../../../shared/utils/async-handler";
import { jwtAuthMiddleware } from "../../auth/middleware/jwt-auth.middleware";
import { requireRoles } from "../../rbac/middleware/role.middleware";
import { ExpenseLedgerController } from "../controller/expense-ledger.controller";
import { listExpenseLedgerSchema } from "../validator/expense-ledger.validator";

const router = Router();
const controller = new ExpenseLedgerController();

router.get("/", jwtAuthMiddleware, requireRoles("Owner", "Manager", "Supervisor"), validateRequest(listExpenseLedgerSchema), asyncHandler(controller.list));

export { router as expenseLedgerRoutes };
