import { NextFunction, Request, Response, Router } from "express";
import { AppError } from "../../../core/exceptions/app-error";
import { validateRequest } from "../../../core/middleware/validate-request";
import { asyncHandler } from "../../../shared/utils/async-handler";
import { jwtAuthMiddleware } from "../../auth/middleware/jwt-auth.middleware";
import { BillingChangeController } from "../../billing/controller/billing-change.controller";
import { BillingController } from "../../billing/controller/billing.controller";
import {
  billingAccountUpdateSchema,
  billingInvoiceIdSchema,
  billingReceiptIdSchema,
  cancellationScheduleSchema,
  checkoutConfirmSchema,
  checkoutCreateSchema,
  checkoutIdSchema,
  emptyBillingMutationSchema,
  paymentRecoveryConfirmSchema,
  paymentRecoveryStartSchema,
  planChangeConfirmSchema,
  planChangePreviewSchema
} from "../../billing/validator/billing.validator";
import { TenantSubscriptionController } from "../controller/tenant-subscription.controller";

const router = Router();
const controller = new TenantSubscriptionController();
const billingController = new BillingController();
const billingChangeController = new BillingChangeController();

function requireBillingOwner(req: Request, _res: Response, next: NextFunction) {
  if (req.auth?.roleName !== "Owner") {
    return next(new AppError("Only the account owner can manage subscription billing", 403, "BILLING_OWNER_REQUIRED", {
      userMessage: "Only the account owner can manage the BrickOps subscription and billing details."
    }));
  }
  next();
}

router.get("/plans/public", asyncHandler(controller.publicPlans));
router.get("/me", jwtAuthMiddleware, asyncHandler(controller.current));
router.get("/billing-account", jwtAuthMiddleware, requireBillingOwner, asyncHandler(billingController.getBillingAccount));
router.patch("/billing-account", jwtAuthMiddleware, requireBillingOwner, validateRequest(billingAccountUpdateSchema), asyncHandler(billingController.updateBillingAccount));
router.post("/checkout", jwtAuthMiddleware, requireBillingOwner, validateRequest(checkoutCreateSchema), asyncHandler(billingController.createCheckout));
router.get("/checkout/:checkoutId/status", jwtAuthMiddleware, requireBillingOwner, validateRequest(checkoutIdSchema), asyncHandler(billingController.getCheckout));
router.post("/checkout/:checkoutId/confirm", jwtAuthMiddleware, requireBillingOwner, validateRequest(checkoutConfirmSchema), asyncHandler(billingController.confirmCheckout));
router.post("/change/preview", jwtAuthMiddleware, requireBillingOwner, validateRequest(planChangePreviewSchema), asyncHandler(billingChangeController.preview));
router.post("/change/confirm", jwtAuthMiddleware, requireBillingOwner, validateRequest(planChangeConfirmSchema), asyncHandler(billingChangeController.confirm));
router.post("/change/cancel-scheduled", jwtAuthMiddleware, requireBillingOwner, validateRequest(emptyBillingMutationSchema), asyncHandler(billingChangeController.cancelScheduledPlanChange));
router.post("/cancel", jwtAuthMiddleware, requireBillingOwner, validateRequest(cancellationScheduleSchema), asyncHandler(billingChangeController.scheduleCancellation));
// Compatibility alias for older deployed clients. The behavior is intentionally
// identical to /cancel and never activates or targets a FREE plan.
router.post("/cancel-to-free", jwtAuthMiddleware, requireBillingOwner, validateRequest(cancellationScheduleSchema), asyncHandler(billingChangeController.scheduleCancellation));

router.post("/payment-method/change", jwtAuthMiddleware, requireBillingOwner, validateRequest(paymentRecoveryStartSchema), asyncHandler(billingController.startPaymentRecovery));
router.post("/payment-method/change/confirm", jwtAuthMiddleware, requireBillingOwner, validateRequest(paymentRecoveryConfirmSchema), asyncHandler(billingController.confirmPaymentRecovery));
router.post("/payment-method/change/reconcile", jwtAuthMiddleware, requireBillingOwner, validateRequest(emptyBillingMutationSchema), asyncHandler(billingController.reconcilePaymentRecovery));

router.get("/invoices", jwtAuthMiddleware, requireBillingOwner, asyncHandler(billingController.listInvoices));
router.get("/invoices/:invoiceId", jwtAuthMiddleware, requireBillingOwner, validateRequest(billingInvoiceIdSchema), asyncHandler(billingController.getInvoice));
router.get("/invoices/:invoiceId/pdf", jwtAuthMiddleware, requireBillingOwner, validateRequest(billingInvoiceIdSchema), asyncHandler(billingController.getInvoicePdf));
router.get("/payments", jwtAuthMiddleware, requireBillingOwner, asyncHandler(billingController.listPayments));
router.get("/receipts/:receiptId", jwtAuthMiddleware, requireBillingOwner, validateRequest(billingReceiptIdSchema), asyncHandler(billingController.getReceipt));
router.get("/receipts/:receiptId/pdf", jwtAuthMiddleware, requireBillingOwner, validateRequest(billingReceiptIdSchema), asyncHandler(billingController.getReceiptPdf));

export { router as tenantSubscriptionRoutes };
