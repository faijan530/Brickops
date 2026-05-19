import { Router } from "express";
import { validateRequest } from "../../../core/middleware/validate-request";
import { asyncHandler } from "../../../shared/utils/async-handler";
import { jwtAuthMiddleware } from "../../auth/middleware/jwt-auth.middleware";
import { requireRoles } from "../../rbac/middleware/role.middleware";
import { CustomerStatementController } from "../controller/customer-statement.controller";
import { getCustomerStatementSchema } from "../validator/customer-statement.validator";

const router = Router();
const controller = new CustomerStatementController();

router.get("/:customerId", jwtAuthMiddleware, requireRoles("Owner", "Manager", "Supervisor"), validateRequest(getCustomerStatementSchema), asyncHandler(controller.getStatement));
router.get("/:customerId/pdf", jwtAuthMiddleware, requireRoles("Owner", "Manager", "Supervisor"), validateRequest(getCustomerStatementSchema), asyncHandler(controller.getPdfStatement));

export { router as customerStatementRoutes };
