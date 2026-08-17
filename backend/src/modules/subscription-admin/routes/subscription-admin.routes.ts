import { Router } from "express";
import { validateRequest } from "../../../core/middleware/validate-request";
import { asyncHandler } from "../../../shared/utils/async-handler";
import { platformAdminAuthMiddleware } from "../../platform-admin-auth/middleware/platform-admin-auth.middleware";
import { requirePlatformRoles } from "../../platform-admin-auth/middleware/platform-admin-role.middleware";
import { SubscriptionAdminController } from "../controller/subscription-admin.controller";
import { activateSubscriptionSchema, cancelSubscriptionSchema, extendTrialSchema, getAdminSubscriptionSchema, renewSubscriptionSchema, subscriptionReasonSchema } from "../validator/subscription-admin.validator";

const router = Router({ mergeParams: true });
const controller = new SubscriptionAdminController();
router.use(platformAdminAuthMiddleware);
router.get("/", requirePlatformRoles("SUPER_ADMIN", "SUPPORT_ADMIN"), validateRequest(getAdminSubscriptionSchema), asyncHandler(controller.get));
router.post("/activate", requirePlatformRoles("SUPER_ADMIN"), validateRequest(activateSubscriptionSchema), asyncHandler(controller.activate));
router.post("/renew", requirePlatformRoles("SUPER_ADMIN"), validateRequest(renewSubscriptionSchema), asyncHandler(controller.renew));
router.post("/extend-trial", requirePlatformRoles("SUPER_ADMIN"), validateRequest(extendTrialSchema), asyncHandler(controller.extendTrial));
router.post("/suspend", requirePlatformRoles("SUPER_ADMIN"), validateRequest(subscriptionReasonSchema), asyncHandler(controller.suspend));
router.post("/reactivate", requirePlatformRoles("SUPER_ADMIN"), validateRequest(subscriptionReasonSchema), asyncHandler(controller.reactivate));
router.post("/cancel", requirePlatformRoles("SUPER_ADMIN"), validateRequest(cancelSubscriptionSchema), asyncHandler(controller.cancel));
export { router as subscriptionAdminRoutes };
