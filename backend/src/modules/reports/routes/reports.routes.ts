import { Router } from "express";
import { validateRequest } from "../../../core/middleware/validate-request";
import { requireSubscriptionFeature } from "../../../core/subscription/subscription-feature.middleware";
import { asyncHandler } from "../../../shared/utils/async-handler";
import { jwtAuthMiddleware } from "../../auth/middleware/jwt-auth.middleware";
import { requireRoles } from "../../rbac/middleware/role.middleware";
import { ReportsController } from "../controller/reports.controller";
import { reportEntityQuerySchema, reportInventoryQuerySchema, reportQuerySchema } from "../validator/reports.validator";

const router = Router();
const controller = new ReportsController();
const reportsEntitlement = requireSubscriptionFeature("advancedReports");

router.get("/production", jwtAuthMiddleware, reportsEntitlement, requireRoles("Owner", "Manager", "Supervisor"), validateRequest(reportQuerySchema), asyncHandler(controller.production));
router.get("/inventory", jwtAuthMiddleware, reportsEntitlement, requireRoles("Owner", "Manager", "Supervisor"), validateRequest(reportInventoryQuerySchema), asyncHandler(controller.inventory));
router.get("/sales", jwtAuthMiddleware, reportsEntitlement, requireRoles("Owner", "Manager", "Accountant"), validateRequest(reportQuerySchema), asyncHandler(controller.sales));
router.get("/financial", jwtAuthMiddleware, reportsEntitlement, requireRoles("Owner", "Manager", "Accountant"), validateRequest(reportEntityQuerySchema), asyncHandler(controller.financial));
router.get("/expenses", jwtAuthMiddleware, reportsEntitlement, requireRoles("Owner", "Manager", "Accountant"), validateRequest(reportQuerySchema), asyncHandler(controller.expenses));
router.get("/customers", jwtAuthMiddleware, reportsEntitlement, requireRoles("Owner", "Manager", "Accountant"), validateRequest(reportEntityQuerySchema), asyncHandler(controller.customers));
router.get("/vendors", jwtAuthMiddleware, reportsEntitlement, requireRoles("Owner", "Manager", "Accountant"), validateRequest(reportEntityQuerySchema), asyncHandler(controller.vendors));
router.get("/labour", jwtAuthMiddleware, reportsEntitlement, requireRoles("Owner", "Manager", "Supervisor", "Accountant"), validateRequest(reportQuerySchema), asyncHandler(controller.labour));
router.get("/cashiers", jwtAuthMiddleware, reportsEntitlement, requireRoles("Owner", "Manager", "Accountant"), validateRequest(reportQuerySchema), asyncHandler(controller.cashiers));
router.get("/purchases", jwtAuthMiddleware, reportsEntitlement, requireRoles("Owner", "Manager", "Accountant"), validateRequest(reportQuerySchema), asyncHandler(controller.purchases));
router.get("/collections", jwtAuthMiddleware, reportsEntitlement, requireRoles("Owner", "Manager", "Accountant"), validateRequest(reportQuerySchema), asyncHandler(controller.collections));
router.get("/vendor-payments", jwtAuthMiddleware, reportsEntitlement, requireRoles("Owner", "Manager", "Accountant"), validateRequest(reportQuerySchema), asyncHandler(controller.vendorPayments));

export { router as reportsRoutes };
