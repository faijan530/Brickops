import { Router } from "express";
import { validateRequest } from "../../../core/middleware/validate-request";
import { asyncHandler } from "../../../shared/utils/async-handler";
import { platformAdminAuthMiddleware } from "../../platform-admin-auth/middleware/platform-admin-auth.middleware";
import { requirePlatformRoles } from "../../platform-admin-auth/middleware/platform-admin-role.middleware";
import { SubscriptionPaymentController } from "../controller/subscription-payment.controller";
import { listSubscriptionPaymentsSchema, recordSubscriptionPaymentSchema, reverseSubscriptionPaymentSchema } from "../validator/subscription-payment.validator";

const router = Router({ mergeParams: true });
const controller = new SubscriptionPaymentController();
router.use(platformAdminAuthMiddleware);
router.get("/", requirePlatformRoles("SUPER_ADMIN", "SUPPORT_ADMIN"), validateRequest(listSubscriptionPaymentsSchema), asyncHandler(controller.list));
router.post("/", requirePlatformRoles("SUPER_ADMIN"), validateRequest(recordSubscriptionPaymentSchema), asyncHandler(controller.record));
router.post("/:paymentId/reverse", requirePlatformRoles("SUPER_ADMIN"), validateRequest(reverseSubscriptionPaymentSchema), asyncHandler(controller.reverse));
export { router as subscriptionPaymentRoutes };
