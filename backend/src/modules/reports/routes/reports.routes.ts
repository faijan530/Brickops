import { Router } from "express";
import { validateRequest } from "../../../core/middleware/validate-request";
import { asyncHandler } from "../../../shared/utils/async-handler";
import { jwtAuthMiddleware } from "../../auth/middleware/jwt-auth.middleware";
import { requireRoles } from "../../rbac/middleware/role.middleware";
import { ReportsController } from "../controller/reports.controller";
import { reportEntityQuerySchema, reportInventoryQuerySchema, reportQuerySchema } from "../validator/reports.validator";

const router = Router();
const controller = new ReportsController();

router.get("/production", jwtAuthMiddleware, requireRoles("Owner", "Manager", "Supervisor"), validateRequest(reportQuerySchema), asyncHandler(controller.production));
router.get("/inventory", jwtAuthMiddleware, requireRoles("Owner", "Manager", "Supervisor"), validateRequest(reportInventoryQuerySchema), asyncHandler(controller.inventory));
router.get("/sales", jwtAuthMiddleware, requireRoles("Owner", "Manager", "Accountant"), validateRequest(reportQuerySchema), asyncHandler(controller.sales));
router.get("/financial", jwtAuthMiddleware, requireRoles("Owner", "Manager", "Accountant"), validateRequest(reportEntityQuerySchema), asyncHandler(controller.financial));
router.get("/expenses", jwtAuthMiddleware, requireRoles("Owner", "Manager", "Accountant"), validateRequest(reportQuerySchema), asyncHandler(controller.expenses));

router.get("/customers", jwtAuthMiddleware, requireRoles("Owner", "Manager", "Accountant"), validateRequest(reportEntityQuerySchema), asyncHandler(controller.customers));
router.get("/vendors", jwtAuthMiddleware, requireRoles("Owner", "Manager", "Accountant"), validateRequest(reportEntityQuerySchema), asyncHandler(controller.vendors));
router.get("/labour", jwtAuthMiddleware, requireRoles("Owner", "Manager", "Supervisor", "Accountant"), validateRequest(reportQuerySchema), asyncHandler(controller.labour));
router.get("/cashiers", jwtAuthMiddleware, requireRoles("Owner", "Manager", "Accountant"), validateRequest(reportQuerySchema), asyncHandler(controller.cashiers));
router.get("/purchases", jwtAuthMiddleware, requireRoles("Owner", "Manager", "Accountant"), validateRequest(reportQuerySchema), asyncHandler(controller.purchases));
router.get("/collections", jwtAuthMiddleware, requireRoles("Owner", "Manager", "Accountant"), validateRequest(reportQuerySchema), asyncHandler(controller.collections));
router.get("/vendor-payments", jwtAuthMiddleware, requireRoles("Owner", "Manager", "Accountant"), validateRequest(reportQuerySchema), asyncHandler(controller.vendorPayments));

export { router as reportsRoutes };
