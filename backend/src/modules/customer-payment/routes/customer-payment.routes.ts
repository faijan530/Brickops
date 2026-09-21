import { Router } from "express";
import { validateRequest } from "../../../core/middleware/validate-request";
import { asyncHandler } from "../../../shared/utils/async-handler";
import { jwtAuthMiddleware } from "../../auth/middleware/jwt-auth.middleware";
import { requireRoles } from "../../rbac/middleware/role.middleware";
import { CustomerPaymentController } from "../controller/customer-payment.controller";
import { createCustomerPaymentSchema, listCustomerPaymentsSchema, reverseCustomerPaymentSchema } from "../validator/customer-payment.validator";
import { getCustomerPaymentReceiptSchema } from "../validator/customer-payment-receipt.validator";

const router = Router();
const controller = new CustomerPaymentController();

router.post("/", jwtAuthMiddleware, requireRoles("Owner", "Manager"), validateRequest(createCustomerPaymentSchema), asyncHandler(controller.create));
router.post("/:paymentId/reverse", jwtAuthMiddleware, requireRoles("Owner", "Manager"), validateRequest(reverseCustomerPaymentSchema), asyncHandler(controller.reverse));
router.get("/:paymentId/receipt", jwtAuthMiddleware, requireRoles("Owner", "Manager", "Supervisor"), validateRequest(getCustomerPaymentReceiptSchema), asyncHandler(controller.getReceipt));
router.get("/:paymentId/receipt/pdf", jwtAuthMiddleware, requireRoles("Owner", "Manager", "Supervisor"), validateRequest(getCustomerPaymentReceiptSchema), asyncHandler(controller.getReceiptPdf));
router.get("/", jwtAuthMiddleware, requireRoles("Owner", "Manager", "Supervisor"), validateRequest(listCustomerPaymentsSchema), asyncHandler(controller.list));

export { router as customerPaymentRoutes };
