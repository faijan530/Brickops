import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import test from "node:test";
import { prisma } from "../../src/core/prisma/client";
import {
  DisabledNotificationProvider,
  NotificationProviderError,
  type NotificationDeliveryProvider
} from "../../src/modules/notifications/provider/notification-delivery.provider";
import type { NotificationProviderRegistry } from "../../src/modules/notifications/provider/notification-provider.factory";
import {
  notificationDeliveryRepository,
  type NotificationDeliveryRow
} from "../../src/modules/notifications/repository/notification-delivery.repository";
import type { NotificationOutboxWorkerRow } from "../../src/modules/notifications/repository/notification-outbox.repository";
import { businessNotificationHooks } from "../../src/modules/notifications/service/business-notification-hooks";
import { NotificationDeliveryWorker } from "../../src/modules/notifications/service/notification-delivery.worker";
import { enqueueNotificationIntent } from "../../src/modules/notifications/service/notification-outbox-event";
import { notificationOutboxWorker } from "../../src/modules/notifications/service/notification-outbox.worker";
import { NotificationsService } from "../../src/modules/notifications/service/notifications.service";
import { registerTenant } from "../helpers/vendor-test.utils";

type DeliveryState = {
  id: string;
  status: string;
  attemptCount: number;
  nextAttemptAt: Date | null;
  lastErrorCode: string | null;
  providerMessageId: string | null;
  destinationMasked: string | null;
};

class FakePushProvider implements NotificationDeliveryProvider {
  readonly channel = "PUSH" as const;
  readonly name = "EXPO";
  calls = 0;
  transientFailuresLeft = 0;
  permanentFailure = false;

  isConfigured() {
    return true;
  }

  async send() {
    this.calls += 1;
    if (this.permanentFailure) {
      throw new NotificationProviderError({
        message: "Permanent fake provider failure",
        code: "FAKE_PERMANENT",
        transient: false
      });
    }
    if (this.transientFailuresLeft > 0) {
      this.transientFailuresLeft -= 1;
      throw new NotificationProviderError({
        message: "Temporary fake provider failure",
        code: "FAKE_TEMPORARY",
        transient: true
      });
    }
    return { providerMessageId: `fake-ticket-${this.calls}` };
  }
}

async function claimOutboxById(id: string) {
  const rows = await prisma.$queryRaw<NotificationOutboxWorkerRow[]>`
    UPDATE "NotificationOutbox"
    SET
      "status" = 'PROCESSING'::"NotificationOutboxStatus",
      "attempts" = "attempts" + 1,
      "updatedAt" = CURRENT_TIMESTAMP
    WHERE "id" = ${id}::uuid
      AND "status" IN ('PENDING'::"NotificationOutboxStatus", 'FAILED'::"NotificationOutboxStatus")
    RETURNING
      "id", "tenantId", "eventCode", "aggregateType", "aggregateId",
      "payload", "status"::text AS "status", "attempts", "availableAt",
      "processedAt", "lastErrorCode", "dedupeKey", "createdAt", "updatedAt"
  `;
  assert.equal(rows.length, 1, "expected outbox row to be claimable");
  return rows[0];
}

async function claimDeliveryById(id: string) {
  const rows = await prisma.$queryRaw<NotificationDeliveryRow[]>`
    UPDATE "NotificationDelivery"
    SET
      "status" = 'PROCESSING'::"NotificationDeliveryStatus",
      "attemptCount" = "attemptCount" + 1,
      "lastAttemptAt" = CURRENT_TIMESTAMP,
      "updatedAt" = CURRENT_TIMESTAMP
    WHERE "id" = ${id}::uuid
      AND "status" IN ('PENDING'::"NotificationDeliveryStatus", 'FAILED'::"NotificationDeliveryStatus")
    RETURNING
      "id", "tenantId", "outboxId", "notificationId", "userId",
      "channel"::text AS "channel", "destinationMasked", "templateCode", "locale",
      "status"::text AS "status", "provider", "providerMessageId",
      "attemptCount", "nextAttemptAt", "lastAttemptAt", "lastErrorCode",
      "sentAt", "deliveredAt", "failedAt", "cancelledAt", "createdAt", "updatedAt"
  `;
  assert.equal(rows.length, 1, "expected delivery row to be claimable");
  return rows[0];
}

async function deliveryState(id: string) {
  const rows = await prisma.$queryRaw<DeliveryState[]>`
    SELECT
      "id", "status"::text AS "status", "attemptCount", "nextAttemptAt",
      "lastErrorCode", "providerMessageId", "destinationMasked"
    FROM "NotificationDelivery"
    WHERE "id" = ${id}::uuid
  `;
  return rows[0]!;
}

test("integration: N05 durable notification delivery retries, cancellation and concurrent claims", async () => {
  const owner = await registerTenant();
  const { tenantId, userId } = owner;
  const notifications = new NotificationsService();

  await notifications.updatePreference({
    tenantId,
    userId,
    category: "SYSTEM",
    pushEnabled: true,
    minimumPriority: "HIGH"
  });

  const token = `ExpoPushToken[n05-${randomUUID()}]`;
  await notifications.registerDevice({
    tenantId,
    userId,
    platform: "ANDROID",
    provider: "EXPO",
    token
  });

  const fakePush = new FakePushProvider();
  const registry: NotificationProviderRegistry = {
    PUSH: fakePush,
    EMAIL: new DisabledNotificationProvider("EMAIL", "UNCONFIGURED_EMAIL"),
    SMS: new DisabledNotificationProvider("SMS", "UNCONFIGURED_SMS"),
    WHATSAPP: new DisabledNotificationProvider("WHATSAPP", "UNCONFIGURED_WHATSAPP")
  };
  const deliveryWorker = new NotificationDeliveryWorker(registry);

  // Existing domain hooks now enqueue first instead of invoking an external provider.
  const hookCustomerId = randomUUID();
  const hookPaymentId = randomUUID();
  await businessNotificationHooks.customerPaymentRecorded({
    tenantId,
    actorUserId: userId,
    customerId: hookCustomerId,
    paymentId: hookPaymentId,
    amount: 1234
  });
  const hookDedupe = `NOTIFY:CUSTOMER_PAYMENT_RECORDED:${hookPaymentId}`;
  const hookOutboxRows = await prisma.$queryRaw<NotificationOutboxWorkerRow[]>`
    SELECT
      "id", "tenantId", "eventCode", "aggregateType", "aggregateId",
      "payload", "status"::text AS "status", "attempts", "availableAt",
      "processedAt", "lastErrorCode", "dedupeKey", "createdAt", "updatedAt"
    FROM "NotificationOutbox"
    WHERE "tenantId" = ${tenantId}::uuid
      AND "dedupeKey" = ${hookDedupe}
    LIMIT 1
  `;
  assert.equal(hookOutboxRows.length, 1, "business hook should persist outbox event");
  assert.equal(hookOutboxRows[0].status, "PENDING");

  const beforeHookMaterialize = await prisma.notification.count({
    where: { tenantId, dedupeKey: `CUSTOMER_PAYMENT_RECORDED:${hookPaymentId}` }
  });
  assert.equal(beforeHookMaterialize, 0, "business hook must not directly publish before worker materialization");

  const hookClaim = await claimOutboxById(hookOutboxRows[0].id);
  await notificationOutboxWorker.processRow(hookClaim);
  assert.equal(
    await prisma.notification.count({ where: { tenantId, dedupeKey: `CUSTOMER_PAYMENT_RECORDED:${hookPaymentId}` } }),
    1
  );

  async function createPushDelivery(label: string) {
    const aggregateId = randomUUID();
    const dedupeKey = `N05_${label}:${randomUUID()}`;
    const outbox = await enqueueNotificationIntent({
      notification: {
        tenantId,
        actorUserId: userId,
        eventType: `N05_${label}`,
        category: "SYSTEM",
        title: `N05 ${label}`,
        message: "Durable notification delivery fixture.",
        priority: "HIGH",
        roleNames: ["Owner"],
        includeActor: true,
        dedupeKey
      },
      aggregateType: "TEST",
      aggregateId,
      dedupeKey
    });

    const claimedOutbox = await claimOutboxById(outbox.id);
    const processed = await notificationOutboxWorker.processRow(claimedOutbox);
    assert.equal(processed.completed, true);

    const rows = await prisma.$queryRaw<Array<{ id: string; notificationId: string }>>`
      SELECT "id", "notificationId"
      FROM "NotificationDelivery"
      WHERE "outboxId" = ${outbox.id}::uuid
        AND "userId" = ${userId}::uuid
        AND "channel" = 'PUSH'::"NotificationChannel"
      LIMIT 1
    `;
    assert.equal(rows.length, 1, "outbox materialization should create one push delivery");
    return { outbox, deliveryId: rows[0].id, notificationId: rows[0].notificationId };
  }

  // Success.
  const success = await createPushDelivery("SUCCESS");
  await claimDeliveryById(success.deliveryId);
  const successResult = await deliveryWorker.processClaimedDelivery(success.deliveryId);
  assert.equal(successResult.status, "SENT");
  const successState = await deliveryState(success.deliveryId);
  assert.equal(successState.status, "SENT");
  assert.ok(successState.providerMessageId?.startsWith("fake-ticket-"));
  assert.ok(successState.destinationMasked);
  assert.equal(successState.destinationMasked?.includes(token), false, "full push token must not be stored in delivery history");

  // Temporary provider failure -> scheduled retry -> success.
  fakePush.transientFailuresLeft = 1;
  const temporary = await createPushDelivery("TEMPORARY");
  await claimDeliveryById(temporary.deliveryId);
  const firstAttempt = await deliveryWorker.processClaimedDelivery(temporary.deliveryId);
  assert.equal(firstAttempt.status, "FAILED");
  assert.equal(firstAttempt.transient, true);

  let temporaryState = await deliveryState(temporary.deliveryId);
  assert.equal(temporaryState.status, "FAILED");
  assert.equal(temporaryState.attemptCount, 1);
  assert.ok(temporaryState.nextAttemptAt);
  assert.equal(temporaryState.lastErrorCode, "FAKE_TEMPORARY");

  await prisma.$executeRaw`
    UPDATE "NotificationDelivery"
    SET "nextAttemptAt" = CURRENT_TIMESTAMP - INTERVAL '1 second'
    WHERE "id" = ${temporary.deliveryId}::uuid
  `;
  await claimDeliveryById(temporary.deliveryId);
  const retryAttempt = await deliveryWorker.processClaimedDelivery(temporary.deliveryId);
  assert.equal(retryAttempt.status, "SENT");
  temporaryState = await deliveryState(temporary.deliveryId);
  assert.equal(temporaryState.status, "SENT");
  assert.equal(temporaryState.attemptCount, 2);
  assert.equal(temporaryState.nextAttemptAt, null);

  // Permanent provider failure is terminal and not left retryable.
  fakePush.permanentFailure = true;
  const permanent = await createPushDelivery("PERMANENT");
  await claimDeliveryById(permanent.deliveryId);
  const permanentResult = await deliveryWorker.processClaimedDelivery(permanent.deliveryId);
  assert.equal(permanentResult.status, "FAILED");
  assert.equal(permanentResult.transient, false);
  const permanentState = await deliveryState(permanent.deliveryId);
  assert.equal(permanentState.status, "FAILED");
  assert.equal(permanentState.attemptCount, 1);
  assert.equal(permanentState.nextAttemptAt, null);
  assert.equal(permanentState.lastErrorCode, "FAKE_PERMANENT");

  const terminalReclaim = await notificationDeliveryRepository.claimBatch(100);
  assert.equal(
    terminalReclaim.some((row) => row.id === permanent.deliveryId),
    false,
    "permanent FAILED delivery with no retry timestamp must remain terminal"
  );
  fakePush.permanentFailure = false;

  // Missing provider configuration cancels only that channel; inbox/outbox stay complete.
  const emailDelivery = await notificationDeliveryRepository.ensure({
    tenantId,
    outboxId: success.outbox.id,
    notificationId: success.notificationId,
    userId,
    channel: "EMAIL",
    provider: "UNCONFIGURED_EMAIL"
  });
  await claimDeliveryById(emailDelivery.id);
  const disabledResult = await deliveryWorker.processClaimedDelivery(emailDelivery.id);
  assert.equal(disabledResult.status, "CANCELLED");
  assert.equal(disabledResult.code, "PROVIDER_NOT_CONFIGURED");
  assert.equal((await deliveryState(emailDelivery.id)).status, "CANCELLED");

  // Stale policy cancels before provider send.
  const stale = await createPushDelivery("STALE");
  const callsBeforeStale = fakePush.calls;
  await claimDeliveryById(stale.deliveryId);
  const staleWorker = new NotificationDeliveryWorker(registry, async () => true);
  const staleResult = await staleWorker.processClaimedDelivery(stale.deliveryId);
  assert.equal(staleResult.status, "CANCELLED");
  assert.equal(staleResult.code, "STALE_EVENT");
  assert.equal(fakePush.calls, callsBeforeStale, "stale delivery must not invoke provider");

  // Two concurrent claimers cannot both own one pending delivery.
  const concurrent = await createPushDelivery("CONCURRENT");
  await prisma.$executeRaw`
    UPDATE "NotificationDelivery"
    SET "createdAt" = TIMESTAMP '2000-01-01 00:00:00',
        "nextAttemptAt" = TIMESTAMP '2000-01-01 00:00:00'
    WHERE "id" = ${concurrent.deliveryId}::uuid
  `;

  const [claimA, claimB] = await Promise.all([
    notificationDeliveryRepository.claimBatch(1),
    notificationDeliveryRepository.claimBatch(1)
  ]);
  const claimedIds = [...claimA, ...claimB].map((row) => row.id);
  assert.equal(claimedIds.filter((id) => id === concurrent.deliveryId).length, 1);

  const concurrentState = await deliveryState(concurrent.deliveryId);
  assert.equal(concurrentState.status, "PROCESSING");
  assert.equal(concurrentState.attemptCount, 1);
});
