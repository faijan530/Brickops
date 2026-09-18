import { AppError } from "../../../core/exceptions/app-error";
import { prisma } from "../../../core/prisma/client";
import { NotificationsRepository } from "../repository/notifications.repository";
import { ExpoPushService } from "./expo-push.service";
import { NotificationPriority, PRIORITY_RANK, shouldDeliverInApp, shouldDeliverPush } from "./notification-policy";
import { notificationStreamBroker } from "./notification-stream";
import { buildNotificationRecipientWhere } from "./notification-targeting";

export type PublishNotificationInput = {
  tenantId: string;
  actorUserId?: string;
  plantId?: string;
  eventType: string;
  category: string;
  title: string;
  message: string;
  priority: NotificationPriority;
  roleNames: string[];
  involvedUserIds?: string[];
  referenceType?: string;
  referenceId?: string;
  webPath?: string;
  mobilePath?: string;
  metadata?: unknown;
  dedupeKey?: string;
  includeActor?: boolean;
};

export type MaterializedNotification = {
  notificationId: string;
  created: boolean;
  inAppUserIds: string[];
  pushUserIds: string[];
};

const DEFAULT_CATEGORIES = ["OPERATIONS", "INVENTORY", "SALES", "FINANCE", "PEOPLE", "SYSTEM"];
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export class NotificationsService {
  private readonly repo = new NotificationsRepository();
  private readonly push = new ExpoPushService();

  private async syncOperationalAlerts(tenantId: string) {
    const alerts = await prisma.alert.findMany({
      where: {
        tenantId,
        isResolved: false,
        severity: { in: ["HIGH", "CRITICAL"] },
        createdAt: { gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) }
      },
      orderBy: { createdAt: "desc" },
      take: 50
    });

    for (const alert of alerts) {
      const lowStock = alert.alertType.toUpperCase().includes("STOCK");
      await this.publish({
        tenantId,
        plantId: alert.plantId ?? undefined,
        eventType: `OPERATIONAL_ALERT_${alert.alertType}`,
        category: lowStock ? "INVENTORY" : "OPERATIONS",
        title: lowStock ? "Stock needs attention" : "Operational alert",
        message: alert.message,
        priority: alert.severity === "CRITICAL" ? "URGENT" : "HIGH",
        roleNames: ["Owner", "Manager", "Supervisor", "Accountant"],
        referenceType: alert.referenceType,
        referenceId: alert.referenceId ?? undefined,
        webPath: lowStock ? "/dashboard/inventory" : "/dashboard/alerts",
        mobilePath: "/action-centre",
        metadata: { alertId: alert.id, alertType: alert.alertType },
        dedupeKey: `OPERATIONAL_ALERT:${alert.id}`,
        includeActor: true
      });
    }
  }

  async list(input: { tenantId: string; userId: string; status?: string; page?: number; pageSize?: number }) {
    await this.syncOperationalAlerts(input.tenantId);
    const requestedPage = Number.isFinite(input.page) ? Math.trunc(input.page as number) : 1;
    const requestedPageSize = Number.isFinite(input.pageSize) ? Math.trunc(input.pageSize as number) : 20;
    const page = Math.max(1, requestedPage);
    const pageSize = Math.min(50, Math.max(1, requestedPageSize));
    const rows = await this.repo.list({ tenantId: input.tenantId, userId: input.userId, unreadOnly: input.status === "unread", page, pageSize });
    const unreadCount = await this.repo.unreadCount(input.tenantId, input.userId);
    return { rows, unreadCount, page, pageSize };
  }

  async unreadCount(tenantId: string, userId: string) {
    await this.syncOperationalAlerts(tenantId);
    return { unreadCount: await this.repo.unreadCount(tenantId, userId) };
  }

  async markRead(input: { tenantId: string; userId: string; notificationId: string; read: boolean }) {
    if (!UUID_RE.test(input.notificationId)) {
      throw new AppError("Invalid notification id", 400, "NOTIFICATION_ID_INVALID");
    }
    const changed = await this.repo.markRead(input.tenantId, input.userId, input.notificationId, input.read);
    if (!changed) throw new AppError("Notification not found", 404, "NOTIFICATION_NOT_FOUND");
    const unreadCount = await this.repo.unreadCount(input.tenantId, input.userId);
    notificationStreamBroker.publish([input.userId], { type: "notification.count", data: { unreadCount } });
    return { id: input.notificationId, read: input.read, unreadCount };
  }

  async markAllRead(tenantId: string, userId: string) {
    const changed = await this.repo.markAllRead(tenantId, userId);
    notificationStreamBroker.publish([userId], { type: "notification.count", data: { unreadCount: 0 } });
    return { updated: Number(changed), unreadCount: 0 };
  }

  async markSeen(tenantId: string, userId: string) {
    const changed = await this.repo.markSeen(tenantId, userId);
    return { updated: Number(changed) };
  }

  async getPreferences(tenantId: string, userId: string) {
    const existing = await this.repo.listPreferences(tenantId, userId);
    const byCategory = new Map(existing.map((row) => [row.category, row]));
    return DEFAULT_CATEGORIES.map((category) => byCategory.get(category) ?? {
      category,
      inAppEnabled: true,
      pushEnabled: false,
      emailEnabled: false,
      smsEnabled: false,
      minimumPriority: "NORMAL"
    });
  }

  async updatePreference(input: {
    tenantId: string;
    userId: string;
    category: string;
    inAppEnabled?: boolean;
    pushEnabled?: boolean;
    emailEnabled?: boolean;
    smsEnabled?: boolean;
    minimumPriority?: string;
  }) {
    const category = input.category.toUpperCase();
    if (!DEFAULT_CATEGORIES.includes(category)) throw new AppError("Invalid notification category", 400, "NOTIFICATION_CATEGORY_INVALID");
    const minimumPriority = (input.minimumPriority ?? "NORMAL").toUpperCase();
    if (!(minimumPriority in PRIORITY_RANK)) throw new AppError("Invalid notification priority", 400, "NOTIFICATION_PRIORITY_INVALID");
    const current = (await this.getPreferences(input.tenantId, input.userId)).find((row) => row.category === category)!;
    await this.repo.upsertPreference({
      tenantId: input.tenantId,
      userId: input.userId,
      category,
      inAppEnabled: input.inAppEnabled ?? current.inAppEnabled,
      pushEnabled: input.pushEnabled ?? current.pushEnabled,
      emailEnabled: input.emailEnabled ?? current.emailEnabled,
      smsEnabled: input.smsEnabled ?? current.smsEnabled,
      minimumPriority
    });
    return (await this.getPreferences(input.tenantId, input.userId)).find((row) => row.category === category);
  }

  async registerDevice(input: { tenantId: string; userId: string; platform: string; provider: string; token: string }) {
    if (!input.token.trim()) throw new AppError("Push token is required", 400, "NOTIFICATION_DEVICE_TOKEN_REQUIRED");
    const platform = input.platform.toUpperCase();
    const provider = input.provider.toUpperCase();
    if (!["WEB", "ANDROID", "IOS"].includes(platform)) throw new AppError("Unsupported notification device platform", 400, "NOTIFICATION_DEVICE_PLATFORM_INVALID");
    if (!["EXPO", "FCM", "APNS", "WEB_PUSH"].includes(provider)) throw new AppError("Unsupported notification provider", 400, "NOTIFICATION_DEVICE_PROVIDER_INVALID");
    const changed = await this.repo.registerDevice({ ...input, platform, provider, token: input.token.trim() });
    if (!changed) {
      throw new AppError("Push token is already registered to another active account", 409, "NOTIFICATION_DEVICE_TOKEN_IN_USE");
    }
    return { registered: true };
  }

  async disableDevice(input: { tenantId: string; userId: string; token: string }) {
    await this.repo.disableDevice(input.tenantId, input.userId, input.token);
    return { disabled: true };
  }

  async materialize(input: PublishNotificationInput): Promise<MaterializedNotification | null> {
    const recipientWhere = buildNotificationRecipientWhere(input);
    if (!recipientWhere) return null;

    const users = await prisma.user.findMany({
      where: recipientWhere,
      select: { id: true }
    });

    const candidateUserIds = [...new Set(users.map((row) => row.id))];
    if (!candidateUserIds.length) return null;

    const preferences = await this.repo.listCategoryPreferences(input.tenantId, input.category);
    const prefMap = new Map(preferences.map((row) => [row.userId, row]));
    const inAppUserIds = candidateUserIds.filter((userId) => shouldDeliverInApp(prefMap.get(userId), input.priority));
    const pushUserIds = candidateUserIds.filter((userId) => shouldDeliverPush(prefMap.get(userId), input.priority));
    if (!inAppUserIds.length && !pushUserIds.length) return null;

    const persisted = await this.repo.create({ ...input, recipientUserIds: inAppUserIds });

    // Emit realtime frames only for the first logical creation. Retried outbox
    // processing may repair recipient rows idempotently, while normal polling/focus
    // refresh will surface those rows without duplicate realtime noise.
    if (persisted.created && inAppUserIds.length) {
      notificationStreamBroker.publish(inAppUserIds, {
        type: "notification.created",
        data: {
          id: persisted.id,
          eventType: input.eventType,
          category: input.category,
          title: input.title,
          message: input.message,
          priority: input.priority,
          webPath: input.webPath,
          mobilePath: input.mobilePath,
          createdAt: new Date().toISOString()
        }
      });
      for (const userId of inAppUserIds) {
        const unreadCount = await this.repo.unreadCount(input.tenantId, userId);
        notificationStreamBroker.publish([userId], { type: "notification.count", data: { unreadCount } });
      }
    }

    return {
      notificationId: persisted.id,
      created: persisted.created,
      inAppUserIds,
      pushUserIds
    };
  }

  async publish(input: PublishNotificationInput) {
    const materialized = await this.materialize(input);
    if (!materialized || !materialized.created) return null;

    if (materialized.pushUserIds.length) {
      const devices = await this.repo.listEnabledDevices(input.tenantId, materialized.pushUserIds);
      const result = await this.push.send({
        notificationId: materialized.notificationId,
        eventType: input.eventType,
        category: input.category,
        title: input.title,
        message: input.message,
        priority: input.priority,
        mobilePath: input.mobilePath,
        webPath: input.webPath,
        devices
      });
      for (const token of result.invalidTokens) {
        const device = devices.find((row) => row.token === token);
        if (device) await this.repo.disableDevice(input.tenantId, device.userId, token);
      }
    }

    return materialized.notificationId;
  }
}
