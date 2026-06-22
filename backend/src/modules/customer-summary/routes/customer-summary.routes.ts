import { Router } from "express";
import { validateRequest } from "../../../core/middleware/validate-request";
import { asyncHandler } from "../../../shared/utils/async-handler";
import { jwtAuthMiddleware } from "../../auth/middleware/jwt-auth.middleware";
import { requireRoles } from "../../rbac/middleware/role.middleware";
import { CustomerSummaryController } from "../controller/customer-summary.controller";
import { getCustomerSummarySchema, listCustomerOutstandingSchema, reconcileCustomerSummarySchema } from "../validator/customer-summary.validator";

const router = Router();
const controller = new CustomerSummaryController();

router.get("/dashboard", jwtAuthMiddleware, requireRoles("Owner", "Manager", "Supervisor"), asyncHandler(controller.getDashboard));
router.get("/export/pdf", jwtAuthMiddleware, requireRoles("Owner", "Manager", "Supervisor"), validateRequest(listCustomerOutstandingSchema), asyncHandler(controller.exportPdf));
router.get("/reconcile/:customerId", jwtAuthMiddleware, requireRoles("Owner", "Manager"), validateRequest(reconcileCustomerSummarySchema), asyncHandler(controller.reconcile));
router.get("/", jwtAuthMiddleware, requireRoles("Owner", "Manager", "Supervisor"), validateRequest(listCustomerOutstandingSchema), asyncHandler(controller.listOutstanding));
router.get("/:customerId", jwtAuthMiddleware, requireRoles("Owner", "Manager", "Supervisor"), validateRequest(getCustomerSummarySchema), asyncHandler(controller.getByCustomer));

export { router as customerSummaryRoutes };
