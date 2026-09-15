import { Router } from "express";
import { jwtAuthMiddleware } from "../../auth/middleware/jwt-auth.middleware";
import { requireRoles } from "../../rbac/middleware/role.middleware";
import { asyncHandler } from "../../../shared/utils/async-handler";
import { validateRequest } from "../../../core/middleware/validate-request";
import { InvoiceController } from "../controller/invoice.controller";
import {
  getInvoiceBySaleIdSchema,
  getInvoiceProfileSchema,
  listInvoicesSchema,
  updateInvoiceProfileSchema
} from "../validator/invoice.validator";

const router = Router();
const controller = new InvoiceController();

router.get("/", jwtAuthMiddleware, requireRoles("Owner", "Manager", "Supervisor"), validateRequest(listInvoicesSchema), asyncHandler(controller.list));

// Named settings routes must stay above /:saleId.
router.get("/profile", jwtAuthMiddleware, requireRoles("Owner", "Manager"), validateRequest(getInvoiceProfileSchema), asyncHandler(controller.getProfile));
router.put("/profile", jwtAuthMiddleware, requireRoles("Owner", "Manager"), validateRequest(updateInvoiceProfileSchema), asyncHandler(controller.updateProfile));

router.get("/:saleId", jwtAuthMiddleware, requireRoles("Owner", "Manager", "Supervisor"), validateRequest(getInvoiceBySaleIdSchema), asyncHandler(controller.getBySaleId));
router.get("/:saleId/pdf", jwtAuthMiddleware, requireRoles("Owner", "Manager", "Supervisor"), validateRequest(getInvoiceBySaleIdSchema), asyncHandler(controller.getPdfBySaleId));

export { router as invoiceRoutes };
