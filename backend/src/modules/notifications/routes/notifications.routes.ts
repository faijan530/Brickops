import { Router } from "express";
import { validateRequest } from "../../../core/middleware/validate-request";
import { asyncHandler } from "../../../shared/utils/async-handler";
import { jwtAuthMiddleware } from "../../auth/middleware/jwt-auth.middleware";
import { NotificationsController } from "../controller/notifications.controller";
import {
  disableNotificationDeviceSchema,
  emptyNotificationRequestSchema,
  listNotificationsSchema,
  notificationIdSchema,
  registerNotificationDeviceSchema,
  updateNotificationPreferenceSchema
} from "../validator/notifications.validator";

const router = Router();
const controller = new NotificationsController();

router.use(jwtAuthMiddleware);
router.get("/", validateRequest(listNotificationsSchema), asyncHandler(controller.list));
router.get("/unread-count", validateRequest(emptyNotificationRequestSchema), asyncHandler(controller.unreadCount));
router.get("/preferences", validateRequest(emptyNotificationRequestSchema), asyncHandler(controller.preferences));
router.get("/stream", validateRequest(emptyNotificationRequestSchema), asyncHandler(controller.stream));
router.patch("/:id/read", validateRequest(notificationIdSchema), asyncHandler(controller.markRead));
router.patch("/:id/unread", validateRequest(notificationIdSchema), asyncHandler(controller.markUnread));
router.post("/mark-all-read", validateRequest(emptyNotificationRequestSchema), asyncHandler(controller.markAllRead));
router.post("/seen", validateRequest(emptyNotificationRequestSchema), asyncHandler(controller.markSeen));
router.patch("/preferences/:category", validateRequest(updateNotificationPreferenceSchema), asyncHandler(controller.updatePreference));
router.post("/devices", validateRequest(registerNotificationDeviceSchema), asyncHandler(controller.registerDevice));
router.delete("/devices", validateRequest(disableNotificationDeviceSchema), asyncHandler(controller.disableDevice));

export { router as notificationsRoutes };
