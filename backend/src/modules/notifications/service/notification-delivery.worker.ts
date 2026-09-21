import { logger } from "../../../core/logger";
import { prisma } from "../../../core/prisma/client";
import { NotificationsRepository } from "../repository/notifications.repository";
import {
  notificationDeliveryRepository,
  type NotificationDeliveryContext
} from "../repository/notification-delivery.repository";
import {
  NotificationProviderError,
  maskNotificationDestination,
  type NotificationDeliveryChannel,
  type NotificationDeliveryProvider
} from "../provider/notification-delivery.provider";
import {
  createNotificationProviderRegistry,
  type NotificationProviderRegistry
} from "../provider/notification-provider.factory";
import { shouldCancelNotificationDelivery } from "./notification-stale-policy";

type StaleDeliveryPolicy = (context: NotificationDeliveryContext) => Promise<boolean>;

function summarizeDestinations(channel: NotificationDeliveryChannel, destinations: string[]) {
  const first = destinations[0] ? maskNotificationDestination(channel, destinations[0]) : null;
  if (!first) return null;
  return destinations.length > 1 ? `${first} (+${destinations.length - 1})` : first;
}

export class NotificationDeliveryWorker {
  private readonly notificationsRepo = new NotificationsRepository();

  constructor(
    private readonly providers: NotificationProviderRegistry = createNotificationProviderRegistry(),
    private readonly shouldCancel: StaleDeliveryPolicy = shouldCancelNotificationDelivery
  ) {}

  private async resolveDestinations(context: NotificationDeliveryContext, provider: NotificationDeliveryProvider) {
    if (!context.userId) return [];

    if (context.channel === "PUSH") {
      const devices = await this.notificationsRepo.listEnabledDevices(context.tenantId, [context.userId]);
      return devices
        .filter((device) => device.provider.toUpperCase() === provider.name.toUpperCase())
        .map((device) => device.token);
    }

    const user = await prisma.user.findFirst({
      where: {
        id: context.userId,
        tenantId: context.tenantId,
        status: "ACTIVE",
        deletedAt: null
      },
      select: { email: true, mobile: true }
    });
    if (!user) return [];

    if (context.channel === "EMAIL") return user.email ? [user.email] : [];
    if (context.channel === "SMS" || context.channel === "WHATSAPP") return user.mobile ? [user.mobile] : [];
    return [];
  }

  private async disableInvalidPushDestinations(context: NotificationDeliveryContext, destinations: string[]) {
    if (context.channel !== "PUSH" || !context.userId) return;
    for (const destination of destinations) {
      try {
        await this.notificationsRepo.disableDevice(context.tenantId, context.userId, destination);
      } catch (error) {
        logger.warn({
          deliveryId: context.id,
          tenantId: context.tenantId,
          userId: context.userId,
          errorName: error instanceof Error ? error.name : "UnknownError"
        }, "unable to disable invalid push destination after provider response");
      }
    }
  }

  async processClaimedDelivery(deliveryId: string) {
    const context = await notificationDeliveryRepository.context(deliveryId);
    if (!context) {
      await notificationDeliveryRepository.markCancelled(deliveryId, "DELIVERY_CONTENT_UNAVAILABLE");
      return { id: deliveryId, status: "CANCELLED" as const, code: "DELIVERY_CONTENT_UNAVAILABLE" };
    }

    if (await this.shouldCancel(context)) {
      await notificationDeliveryRepository.markCancelled(deliveryId, "STALE_EVENT");
      return { id: deliveryId, status: "CANCELLED" as const, code: "STALE_EVENT" };
    }

    const provider = this.providers[context.channel];
    if (!provider || !provider.isConfigured()) {
      await notificationDeliveryRepository.markCancelled(deliveryId, "PROVIDER_NOT_CONFIGURED");
      return { id: deliveryId, status: "CANCELLED" as const, code: "PROVIDER_NOT_CONFIGURED" };
    }

    if (context.provider.toUpperCase() !== provider.name.toUpperCase()) {
      await notificationDeliveryRepository.markCancelled(deliveryId, "PROVIDER_MISMATCH");
      return { id: deliveryId, status: "CANCELLED" as const, code: "PROVIDER_MISMATCH" };
    }

    const destinations = await this.resolveDestinations(context, provider);
    if (!destinations.length) {
      await notificationDeliveryRepository.markCancelled(deliveryId, "DESTINATION_UNAVAILABLE");
      return { id: deliveryId, status: "CANCELLED" as const, code: "DESTINATION_UNAVAILABLE" };
    }

    await notificationDeliveryRepository.updateMaskedDestination(
      deliveryId,
      summarizeDestinations(context.channel, destinations)
    );

    try {
      const result = await provider.send({
        deliveryId: context.id,
        tenantId: context.tenantId,
        userId: context.userId,
        notificationId: context.notificationId,
        title: context.title,
        message: context.message,
        category: context.category,
        priority: context.priority,
        mobilePath: context.mobilePath,
        webPath: context.webPath,
        destinations
      });

      await notificationDeliveryRepository.markSent(context.id, result.providerMessageId);

      if (result.invalidDestinations?.length) {
        await this.disableInvalidPushDestinations(context, result.invalidDestinations);
      }

      return { id: context.id, status: "SENT" as const };
    } catch (error) {
      if (error instanceof NotificationProviderError) {
        if (error.invalidDestinations.length) {
          await this.disableInvalidPushDestinations(context, error.invalidDestinations);
        }
        await notificationDeliveryRepository.markFailed({
          deliveryId: context.id,
          attemptCount: context.attemptCount,
          errorCode: error.code,
          transient: error.transient
        });
        return {
          id: context.id,
          status: "FAILED" as const,
          code: error.code,
          transient: error.transient
        };
      }

      await notificationDeliveryRepository.markFailed({
        deliveryId: context.id,
        attemptCount: context.attemptCount,
        errorCode: "PROVIDER_UNEXPECTED_ERROR",
        transient: true
      });
      logger.warn({
        deliveryId: context.id,
        tenantId: context.tenantId,
        channel: context.channel,
        provider: context.provider
      }, "notification delivery provider failed unexpectedly");
      return {
        id: context.id,
        status: "FAILED" as const,
        code: "PROVIDER_UNEXPECTED_ERROR",
        transient: true
      };
    }
  }

  async runOnce(limit = 25) {
    const claimed = await notificationDeliveryRepository.claimBatch(limit);
    const results = [];
    for (const row of claimed) {
      try {
        results.push(await this.processClaimedDelivery(row.id));
      } catch (error) {
        try {
          await notificationDeliveryRepository.markFailed({
            deliveryId: row.id,
            attemptCount: row.attemptCount,
            errorCode: "DELIVERY_WORKER_UNEXPECTED_ERROR",
            transient: true
          });
        } catch (markError) {
          logger.error({
            deliveryId: row.id,
            tenantId: row.tenantId,
            errorName: markError instanceof Error ? markError.name : "UnknownError"
          }, "unable to persist unexpected notification delivery failure");
        }
        logger.error({
          deliveryId: row.id,
          tenantId: row.tenantId,
          channel: row.channel,
          errorName: error instanceof Error ? error.name : "UnknownError"
        }, "notification delivery row failed outside normal provider classification");
        results.push({
          id: row.id,
          status: "FAILED" as const,
          code: "DELIVERY_WORKER_UNEXPECTED_ERROR",
          transient: true
        });
      }
    }

    return {
      claimed: claimed.length,
      sent: results.filter((row) => row.status === "SENT").length,
      failed: results.filter((row) => row.status === "FAILED").length,
      cancelled: results.filter((row) => row.status === "CANCELLED").length,
      results
    };
  }
}

export const notificationDeliveryWorker = new NotificationDeliveryWorker();
