import { Router } from "express";
import { validateRequest } from "../../../core/middleware/validate-request";
import { asyncHandler } from "../../../shared/utils/async-handler";
import { jwtAuthMiddleware } from "../../auth/middleware/jwt-auth.middleware";
import { requireRoles } from "../../rbac/middleware/role.middleware";
import { VendorPaymentController } from "../controller/vendor-payment.controller";
import { createVendorPaymentSchema, listVendorPaymentsSchema, reverseVendorPaymentSchema } from "../validator/vendor-payment.validator";

const router = Router();
const controller = new VendorPaymentController();

router.post("/", jwtAuthMiddleware, requireRoles("Owner", "Manager"), validateRequest(createVendorPaymentSchema), asyncHandler(controller.create));
router.get("/", jwtAuthMiddleware, validateRequest(listVendorPaymentsSchema), asyncHandler(controller.list));
router.post("/:id/reverse", jwtAuthMiddleware, requireRoles("Owner", "Manager"), validateRequest(reverseVendorPaymentSchema), asyncHandler(controller.reverse));


export { router as vendorPaymentRoutes };
