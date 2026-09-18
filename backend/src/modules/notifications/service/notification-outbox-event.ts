import { z } from "zod";
import type { PublishNotificationInput } from "./notifications.service";
import {
  notificationOutboxService,
  type NotificationOutboxDb
} from "./notification-outbox.service";

const notificationIntentSchema = z.object({
  actorUserId: z.string().uuid().optional(),
  plantId: z.string().uuid().optional(),
  eventType: z.string().trim().min(1).max(120),
  category: z.string().trim().min(1).max(80),
  title: z.string().trim().min(1).max(180),
  message: z.string().trim().min(1).max(1200),
  priority: z.enum(["LOW", "NORMAL", "HIGH", "URGENT"]),
  roleNames: z.array(z.string().trim().min(1).max(80)).max(20),
  involvedUserIds: z.array(z.string().uuid()).max(100).optional(),
  referenceType: z.string().trim().min(1).max(80).optional(),
  referenceId: z.string().uuid().optional(),
  webPath: z.string().trim().min(1).max(500).optional(),
  mobilePath: z.string().trim().min(1).max(500).optional(),
  metadata: z.unknown().optional(),
  dedupeKey: z.string().trim().min(1).max(240).optional(),
  includeActor: z.boolean().optional()
}).strict();

const notificationOutboxEnvelopeSchema = z.object({
  notification: notificationIntentSchema
}).strict();

export type NotificationOutboxEnvelope = z.infer<typeof notificationOutboxEnvelopeSchema>;

export function parseNotificationOutboxEnvelope(payload: unknown): NotificationOutboxEnvelope {
  return notificationOutboxEnvelopeSchema.parse(payload);
}

export async function enqueueNotificationIntent(input: {
  notification: PublishNotificationInput;
  aggregateType: string;
  aggregateId: string;
  dedupeKey: string;
  eventCode?: string;
  availableAt?: Date;
}, db?: NotificationOutboxDb) {
  const { tenantId, ...notification } = input.notification;

  return notificationOutboxService.enqueue({
    tenantId,
    eventCode: input.eventCode ?? input.notification.eventType,
    aggregateType: input.aggregateType,
    aggregateId: input.aggregateId,
    dedupeKey: input.dedupeKey,
    payload: { notification },
    availableAt: input.availableAt
  }, db);
}
