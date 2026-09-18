import { Router } from "express";
import { asyncHandler } from "../../../shared/utils/async-handler";
import { jwtAuthMiddleware } from "../../auth/middleware/jwt-auth.middleware";
import { NotificationsController } from "../controller/notifications.controller";

const router = Router();
const controller = new NotificationsController();

router.use(jwtAuthMiddleware);
router.get("/", asyncHandler(controller.list));
router.get("/unread-count", asyncHandler(controller.unreadCount));
router.get("/preferences", asyncHandler(controller.preferences));
router.get("/stream", asyncHandler(controller.stream));
router.patch("/:id/read", asyncHandler(controller.markRead));
router.patch("/:id/unread", asyncHandler(controller.markUnread));
router.post("/mark-all-read", asyncHandler(controller.markAllRead));
router.post("/seen", asyncHandler(controller.markSeen));
router.patch("/preferences/:category", asyncHandler(controller.updatePreference));
router.post("/devices", asyncHandler(controller.registerDevice));
router.delete("/devices", asyncHandler(controller.disableDevice));

export { router as notificationsRoutes };
