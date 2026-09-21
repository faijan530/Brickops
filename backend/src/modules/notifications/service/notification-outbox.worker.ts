import { ZodError } from "zod";
import { AppError } from "../../../core/exceptions/app-error";
import { logger } from "../../../core/logger";
import { notificationDeliveryRepository } from "../repository/notification-delivery.repository";
import {
  notificationOutboxRepository,
  type NotificationOutboxWorkerRow
} from "../repository/notification-outbox.repository";
import { createNotificationProviderRegistry } from "../provider/notification-provider.factory";
import { parseNotificationOutboxEnvelope } from "./notification-outbox-event";
import { shouldSuppressNotificationIntent } from "./notification-stale-policy";
import { NotificationsService } from "./notifications.service";

function classifyOutboxError(error: unknown) {
  if (error instanceof ZodError) {
    return { code: "OUTBOX_PAYLOAD_INVALID", transient: false };
  }
  if (error instanceof AppError) {
    return {
      code: error.code || "OUTBOX_APP_ERROR",
      transient: error.statusCode >= 500
    };
  }
  return { code: "OUTBOX_PROCESSING_ERROR", transient: true };
}

export class NotificationOutboxWorker {
  private readonly notifications = new NotificationsService();
  private readonly providers = createNotificationProviderRegistry();

  async processRow(row: NotificationOutboxWorkerRow) {
    try {
      const envelope = parseNotificationOutboxEnvelope(row.payload);
      const suppress = await shouldSuppressNotificationIntent({
        tenantId: row.tenantId,
        eventType: envelope.notification.eventType,
        referenceType: envelope.notification.referenceType,
        referenceId: envelope.notification.referenceId,
        metadata: envelope.notification.metadata
      });
      if (suppress) {
        await notificationOutboxRepository.markCompleted(row.id);
        return { id: row.id, completed: true as const, suppressed: true as const };
      }

      const materialized = await this.notifications.materialize({
        tenantId: row.tenantId,
        ...envelope.notification,
        dedupeKey: envelope.notification.dedupeKey ?? row.dedupeKey
      });

      if (materialized) {
        for (const userId of materialized.pushUserIds) {
          await notificationDeliveryRepository.ensure({
            tenantId: row.tenantId,
            outboxId: row.id,
            notificationId: materialized.notificationId,
            userId,
            channel: "PUSH",
            provider: this.providers.PUSH.name
          });
        }
      }

      await notificationOutboxRepository.markCompleted(row.id);
      return { id: row.id, completed: true as const };
    } catch (error) {
      const classification = classifyOutboxError(error);
      await notificationOutboxRepository.markFailed({
        outboxId: row.id,
        attemptCount: row.attempts,
        errorCode: classification.code,
        transient: classification.transient
      });
      logger.warn({
        outboxId: row.id,
        tenantId: row.tenantId,
        eventCode: row.eventCode,
        errorCode: classification.code,
        transient: classification.transient
      }, "notification outbox processing failed");
      return { id: row.id, completed: false as const, ...classification };
    }
  }

  async runOnce(limit = 25) {
    const rows = await notificationOutboxRepository.claimBatch(limit);
    const results = [];
    for (const row of rows) {
      results.push(await this.processRow(row));
    }
    return {
      claimed: rows.length,
      completed: results.filter((row) => row.completed).length,
      failed: results.filter((row) => !row.completed).length,
      results
    };
  }
}

export const notificationOutboxWorker = new NotificationOutboxWorker();
