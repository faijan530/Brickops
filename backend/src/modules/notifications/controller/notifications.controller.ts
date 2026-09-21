import type { Request, Response } from "express";
import { successResponse } from "../../../shared/utils/api-response";
import { notificationStreamBroker } from "../service/notification-stream";
import { NotificationsService } from "../service/notifications.service";

export class NotificationsController {
  private readonly service = new NotificationsService();

  list = async (req: Request, res: Response) => {
    const data = await this.service.list({
      tenantId: req.auth!.tenantId,
      userId: req.auth!.userId,
      status: typeof req.query.status === "string" ? req.query.status : undefined,
      page: typeof req.query.page === "string" ? Number(req.query.page) : undefined,
      pageSize: typeof req.query.pageSize === "string" ? Number(req.query.pageSize) : undefined
    });
    successResponse(res, "Notifications fetched", data);
  };

  unreadCount = async (req: Request, res: Response) => {
    successResponse(res, "Unread notification count fetched", await this.service.unreadCount(req.auth!.tenantId, req.auth!.userId));
  };

  markRead = async (req: Request, res: Response) => {
    successResponse(res, "Notification updated", await this.service.markRead({ tenantId: req.auth!.tenantId, userId: req.auth!.userId, notificationId: String(req.params.id), read: true }));
  };

  markUnread = async (req: Request, res: Response) => {
    successResponse(res, "Notification updated", await this.service.markRead({ tenantId: req.auth!.tenantId, userId: req.auth!.userId, notificationId: String(req.params.id), read: false }));
  };

  markAllRead = async (req: Request, res: Response) => {
    successResponse(res, "All notifications marked as read", await this.service.markAllRead(req.auth!.tenantId, req.auth!.userId));
  };

  markSeen = async (req: Request, res: Response) => {
    successResponse(res, "Notifications marked as seen", await this.service.markSeen(req.auth!.tenantId, req.auth!.userId));
  };

  preferences = async (req: Request, res: Response) => {
    successResponse(res, "Notification preferences fetched", await this.service.getPreferences(req.auth!.tenantId, req.auth!.userId));
  };

  updatePreference = async (req: Request, res: Response) => {
    successResponse(res, "Notification preference updated", await this.service.updatePreference({
      tenantId: req.auth!.tenantId,
      userId: req.auth!.userId,
      category: String(req.params.category),
      ...req.body
    }));
  };

  registerDevice = async (req: Request, res: Response) => {
    successResponse(res, "Notification device registered", await this.service.registerDevice({ tenantId: req.auth!.tenantId, userId: req.auth!.userId, ...req.body }));
  };

  disableDevice = async (req: Request, res: Response) => {
    successResponse(res, "Notification device disabled", await this.service.disableDevice({ tenantId: req.auth!.tenantId, userId: req.auth!.userId, token: String(req.body.token ?? "") }));
  };

  stream = async (req: Request, res: Response) => {
    res.status(200);
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("Connection", "keep-alive");
    res.flushHeaders?.();
    res.write(`event: connected\ndata: ${JSON.stringify({ connected: true })}\n\n`);

    const unsubscribe = notificationStreamBroker.subscribe(req.auth!.userId, res);
    const heartbeat = setInterval(() => {
      if (!res.writableEnded) res.write(": heartbeat\n\n");
    }, 25_000);

    req.on("close", () => {
      clearInterval(heartbeat);
      unsubscribe();
    });
  };
}
