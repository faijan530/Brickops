import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import test from "node:test";
import { prisma } from "../../src/core/prisma/client";
import {
  DisabledNotificationProvider,
  type NotificationDeliveryProvider
} from "../../src/modules/notifications/provider/notification-delivery.provider";
import type { NotificationProviderRegistry } from "../../src/modules/notifications/provider/notification-provider.factory";
import { notificationDeliveryRepository } from "../../src/modules/notifications/repository/notification-delivery.repository";
import type { NotificationOutboxWorkerRow } from "../../src/modules/notifications/repository/notification-outbox.repository";
import { NotificationDeliveryWorker } from "../../src/modules/notifications/service/notification-delivery.worker";
import { lowStockNotificationEvaluator } from "../../src/modules/notifications/service/low-stock-notification.evaluator";
import { operationalAlertNotificationEvaluator } from "../../src/modules/notifications/service/operational-alert-notification.evaluator";
import { notificationOutboxWorker } from "../../src/modules/notifications/service/notification-outbox.worker";
import { subscriptionRiskNotificationEvaluator } from "../../src/modules/notifications/service/subscription-risk-notification.evaluator";
import { enqueueSubscriptionTransitionNotification } from "../../src/modules/notifications/service/subscription-transition-notification";
import { NotificationsService } from "../../src/modules/notifications/service/notifications.service";
import { registerTenant } from "../helpers/vendor-test.utils";

class N06FakePushProvider implements NotificationDeliveryProvider {
  readonly channel = "PUSH" as const;
  readonly name = "EXPO";
  calls = 0;

  isConfigured() {
    return true;
  }

  async send() {
    this.calls += 1;
    return { providerMessageId: `n06-fake-${this.calls}` };
  }
}

async function claimOutbox(outboxId: string) {
  const rows = await prisma.$queryRaw<NotificationOutboxWorkerRow[]>`
    UPDATE "NotificationOutbox"
    SET
      "status" = 'PROCESSING'::"NotificationOutboxStatus",
      "attempts" = "attempts" + 1,
      "updatedAt" = CURRENT_TIMESTAMP
    WHERE "id" = ${outboxId}::uuid
      AND "status" = 'PENDING'::"NotificationOutboxStatus"
    RETURNING
      "id", "tenantId", "eventCode", "aggregateType", "aggregateId",
      "payload", "status"::text AS "status", "attempts", "availableAt",
      "processedAt", "lastErrorCode", "dedupeKey", "createdAt", "updatedAt"
  `;
  assert.equal(rows.length, 1);
  return rows[0];
}

async function createLowStockFixture(tenantId: string, suffix: string) {
  const plant = await prisma.plant.create({
    data: {
      tenantId,
      name: `N06 Plant ${suffix}`,
      address: "Evaluator test plant",
      state: "Maharashtra",
      district: "Pune",
      status: "ACTIVE"
    }
  });
  const unit = await prisma.unit.create({
    data: {
      tenantId,
      name: `N06 Unit ${suffix}`,
      code: `U${suffix.slice(-6)}`,
      status: "ACTIVE"
    }
  });
  const material = await prisma.materialType.create({
    data: {
      tenantId,
      name: `N06 Material ${suffix}`,
      unitId: unit.id,
      status: "ACTIVE"
    }
  });
  const stock = await prisma.materialStock.create({
    data: {
      tenantId,
      plantId: plant.id,
      materialId: material.id,
      unitId: unit.id,
      currentQuantity: 4,
      lowStockThreshold: 10
    }
  });
  return { plant, unit, material, stock };
}

test("integration: N06 low-stock condition dedupes, clears and reoccurs", async () => {
  const owner = await registerTenant();
  const suffix = randomUUID().slice(0, 8);
  const { stock } = await createLowStockFixture(owner.tenantId, suffix);

  await lowStockNotificationEvaluator.runOnce(500);

  let state = await prisma.notificationConditionState.findUnique({
    where: {
      tenantId_conditionType_referenceType_referenceId: {
        tenantId: owner.tenantId,
        conditionType: "LOW_STOCK",
        referenceType: "material_stock",
        referenceId: stock.id
      }
    }
  });
  assert.ok(state);
  assert.equal(state.status, "ACTIVE");
  assert.equal(state.occurrence, 1);

  const firstDedupe = `LOW_STOCK:${stock.id}:1`;
  assert.equal(
    await prisma.notificationOutbox.count({ where: { tenantId: owner.tenantId, dedupeKey: firstDedupe } }),
    1
  );

  await lowStockNotificationEvaluator.runOnce(500);
  state = await prisma.notificationConditionState.findUnique({
    where: {
      tenantId_conditionType_referenceType_referenceId: {
        tenantId: owner.tenantId,
        conditionType: "LOW_STOCK",
        referenceType: "material_stock",
        referenceId: stock.id
      }
    }
  });
  assert.equal(state?.occurrence, 1, "unchanged low-stock incident must not re-alert");
  assert.equal(
    await prisma.notificationOutbox.count({ where: { tenantId: owner.tenantId, dedupeKey: firstDedupe } }),
    1
  );

  await prisma.materialStock.update({
    where: { id: stock.id },
    data: { currentQuantity: 20 }
  });
  await lowStockNotificationEvaluator.runOnce(500);

  state = await prisma.notificationConditionState.findUnique({
    where: {
      tenantId_conditionType_referenceType_referenceId: {
        tenantId: owner.tenantId,
        conditionType: "LOW_STOCK",
        referenceType: "material_stock",
        referenceId: stock.id
      }
    }
  });
  assert.equal(state?.status, "CLEARED");

  await prisma.materialStock.update({
    where: { id: stock.id },
    data: { currentQuantity: 3 }
  });
  await lowStockNotificationEvaluator.runOnce(500);

  state = await prisma.notificationConditionState.findUnique({
    where: {
      tenantId_conditionType_referenceType_referenceId: {
        tenantId: owner.tenantId,
        conditionType: "LOW_STOCK",
        referenceType: "material_stock",
        referenceId: stock.id
      }
    }
  });
  assert.equal(state?.status, "ACTIVE");
  assert.equal(state?.occurrence, 2);
  assert.equal(
    await prisma.notificationOutbox.count({
      where: { tenantId: owner.tenantId, dedupeKey: `LOW_STOCK:${stock.id}:2` }
    }),
    1
  );
});

test("integration: N06 subscription risk clears on recovery and creates a new incident on recurrence", async () => {
  const owner = await registerTenant();
  const subscription = await prisma.tenantSubscription.findUniqueOrThrow({
    where: { tenantId: owner.tenantId }
  });

  await prisma.tenantSubscription.update({
    where: { tenantId: owner.tenantId },
    data: {
      status: "PAST_DUE",
      currentPeriodEnd: null,
      graceEndsAt: null
    }
  });

  await subscriptionRiskNotificationEvaluator.runOnce(500);

  let state = await prisma.notificationConditionState.findUnique({
    where: {
      tenantId_conditionType_referenceType_referenceId: {
        tenantId: owner.tenantId,
        conditionType: "SUBSCRIPTION_RISK",
        referenceType: "tenant_subscription",
        referenceId: subscription.id
      }
    }
  });
  assert.ok(state);
  assert.equal(state.status, "ACTIVE");
  assert.equal(state.fingerprint, "PAST_DUE");
  assert.equal(state.occurrence, 1);
  assert.equal(
    await prisma.notificationOutbox.count({
      where: { tenantId: owner.tenantId, dedupeKey: `SUBSCRIPTION_RISK:${subscription.id}:1` }
    }),
    1
  );

  await subscriptionRiskNotificationEvaluator.runOnce(500);
  state = await prisma.notificationConditionState.findUnique({
    where: {
      tenantId_conditionType_referenceType_referenceId: {
        tenantId: owner.tenantId,
        conditionType: "SUBSCRIPTION_RISK",
        referenceType: "tenant_subscription",
        referenceId: subscription.id
      }
    }
  });
  assert.equal(state?.occurrence, 1);

  await prisma.tenantSubscription.update({
    where: { tenantId: owner.tenantId },
    data: { status: "ACTIVE", graceEndsAt: null, suspendedAt: null, suspensionReason: null }
  });
  await subscriptionRiskNotificationEvaluator.runOnce(500);

  state = await prisma.notificationConditionState.findUnique({
    where: {
      tenantId_conditionType_referenceType_referenceId: {
        tenantId: owner.tenantId,
        conditionType: "SUBSCRIPTION_RISK",
        referenceType: "tenant_subscription",
        referenceId: subscription.id
      }
    }
  });
  assert.equal(state?.status, "CLEARED");

  await prisma.tenantSubscription.update({
    where: { tenantId: owner.tenantId },
    data: { status: "PAST_DUE" }
  });
  await subscriptionRiskNotificationEvaluator.runOnce(500);

  state = await prisma.notificationConditionState.findUnique({
    where: {
      tenantId_conditionType_referenceType_referenceId: {
        tenantId: owner.tenantId,
        conditionType: "SUBSCRIPTION_RISK",
        referenceType: "tenant_subscription",
        referenceId: subscription.id
      }
    }
  });
  assert.equal(state?.occurrence, 2);
  assert.equal(
    await prisma.notificationOutbox.count({
      where: { tenantId: owner.tenantId, dedupeKey: `SUBSCRIPTION_RISK:${subscription.id}:2` }
    }),
    1
  );
});

test("integration: N06 outbox with no eligible active recipient completes without creating an inbox recipient", async () => {
  const owner = await registerTenant();
  const suffix = randomUUID().slice(0, 8);
  const { stock } = await createLowStockFixture(owner.tenantId, suffix);

  await prisma.user.update({
    where: { id: owner.userId },
    data: { status: "INACTIVE" }
  });

  await lowStockNotificationEvaluator.runOnce(500);
  const dedupeKey = `LOW_STOCK:${stock.id}:1`;
  const outbox = await prisma.notificationOutbox.findFirstOrThrow({
    where: { tenantId: owner.tenantId, dedupeKey }
  });

  const claimed = await claimOutbox(outbox.id);
  const result = await notificationOutboxWorker.processRow(claimed);
  assert.equal(result.completed, true);

  assert.equal(
    await prisma.notification.count({ where: { tenantId: owner.tenantId, dedupeKey } }),
    0,
    "no Notification should be materialized when no active eligible user exists"
  );

  const refreshed = await prisma.notificationOutbox.findUniqueOrThrow({ where: { id: outbox.id } });
  assert.equal(refreshed.status, "COMPLETED");
});


test("integration: N06 stale low-stock push is cancelled after replenishment", async () => {
  const owner = await registerTenant();
  const suffix = randomUUID().slice(0, 8);
  const { stock } = await createLowStockFixture(owner.tenantId, suffix);
  const notifications = new NotificationsService();

  await notifications.updatePreference({
    tenantId: owner.tenantId,
    userId: owner.userId,
    category: "INVENTORY",
    pushEnabled: true,
    minimumPriority: "LOW"
  });
  await notifications.registerDevice({
    tenantId: owner.tenantId,
    userId: owner.userId,
    platform: "ANDROID",
    provider: "EXPO",
    token: `ExpoPushToken[n06-${randomUUID()}]`
  });

  await lowStockNotificationEvaluator.runOnce(500);
  const dedupeKey = `LOW_STOCK:${stock.id}:1`;
  const outbox = await prisma.notificationOutbox.findFirstOrThrow({
    where: { tenantId: owner.tenantId, dedupeKey }
  });

  const claimedOutbox = await claimOutbox(outbox.id);
  const materialized = await notificationOutboxWorker.processRow(claimedOutbox);
  assert.equal(materialized.completed, true);

  const delivery = await prisma.notificationDelivery.findFirstOrThrow({
    where: { outboxId: outbox.id, userId: owner.userId, channel: "PUSH" }
  });

  await prisma.materialStock.update({
    where: { id: stock.id },
    data: { currentQuantity: 25 }
  });
  await lowStockNotificationEvaluator.runOnce(500);

  const claimed = await notificationDeliveryRepository.claimBatch(100);
  assert.equal(claimed.some((row) => row.id === delivery.id), true);

  const push = new N06FakePushProvider();
  const registry: NotificationProviderRegistry = {
    PUSH: push,
    EMAIL: new DisabledNotificationProvider("EMAIL", "UNCONFIGURED_EMAIL"),
    SMS: new DisabledNotificationProvider("SMS", "UNCONFIGURED_SMS"),
    WHATSAPP: new DisabledNotificationProvider("WHATSAPP", "UNCONFIGURED_WHATSAPP")
  };
  const worker = new NotificationDeliveryWorker(registry);
  const result = await worker.processClaimedDelivery(delivery.id);

  assert.equal(result.status, "CANCELLED");
  assert.equal(result.code, "STALE_EVENT");
  assert.equal(push.calls, 0, "replenished stock must suppress queued push before provider invocation");

  const refreshed = await prisma.notificationDelivery.findUniqueOrThrow({ where: { id: delivery.id } });
  assert.equal(refreshed.status, "CANCELLED");
  assert.equal(refreshed.lastErrorCode, "STALE_EVENT");
});


test("integration: N06 stale subscription risk push is cancelled after reactivation", async () => {
  const owner = await registerTenant();
  const notifications = new NotificationsService();
  const subscription = await prisma.tenantSubscription.findUniqueOrThrow({
    where: { tenantId: owner.tenantId }
  });

  await notifications.updatePreference({
    tenantId: owner.tenantId,
    userId: owner.userId,
    category: "SYSTEM",
    pushEnabled: true,
    minimumPriority: "HIGH"
  });
  await notifications.registerDevice({
    tenantId: owner.tenantId,
    userId: owner.userId,
    platform: "ANDROID",
    provider: "EXPO",
    token: `ExpoPushToken[n06-subscription-${randomUUID()}]`
  });

  await prisma.tenantSubscription.update({
    where: { tenantId: owner.tenantId },
    data: {
      status: "SUSPENDED",
      suspendedAt: new Date(),
      suspensionReason: "N06 stale-delivery fixture"
    }
  });

  await subscriptionRiskNotificationEvaluator.runOnce(500);
  const dedupeKey = `SUBSCRIPTION_RISK:${subscription.id}:1`;
  const outbox = await prisma.notificationOutbox.findFirstOrThrow({
    where: { tenantId: owner.tenantId, dedupeKey }
  });

  const claimedOutbox = await claimOutbox(outbox.id);
  const materialized = await notificationOutboxWorker.processRow(claimedOutbox);
  assert.equal(materialized.completed, true);

  const delivery = await prisma.notificationDelivery.findFirstOrThrow({
    where: { outboxId: outbox.id, userId: owner.userId, channel: "PUSH" }
  });

  await prisma.tenantSubscription.update({
    where: { tenantId: owner.tenantId },
    data: {
      status: "ACTIVE",
      suspendedAt: null,
      suspensionReason: null,
      graceEndsAt: null
    }
  });
  await subscriptionRiskNotificationEvaluator.runOnce(500);

  const claimed = await notificationDeliveryRepository.claimBatch(100);
  assert.equal(claimed.some((row) => row.id === delivery.id), true);

  const push = new N06FakePushProvider();
  const registry: NotificationProviderRegistry = {
    PUSH: push,
    EMAIL: new DisabledNotificationProvider("EMAIL", "UNCONFIGURED_EMAIL"),
    SMS: new DisabledNotificationProvider("SMS", "UNCONFIGURED_SMS"),
    WHATSAPP: new DisabledNotificationProvider("WHATSAPP", "UNCONFIGURED_WHATSAPP")
  };
  const worker = new NotificationDeliveryWorker(registry);
  const result = await worker.processClaimedDelivery(delivery.id);

  assert.equal(result.status, "CANCELLED");
  assert.equal(result.code, "STALE_EVENT");
  assert.equal(push.calls, 0, "reactivated subscription must suppress stale queued risk push");

  const refreshed = await prisma.notificationDelivery.findUniqueOrThrow({ where: { id: delivery.id } });
  assert.equal(refreshed.status, "CANCELLED");
  assert.equal(refreshed.lastErrorCode, "STALE_EVENT");
});


test("integration: N06 subscription transition condition and outbox co-commit", async () => {
  const owner = await registerTenant();
  const before = await prisma.tenantSubscription.findUniqueOrThrow({
    where: { tenantId: owner.tenantId }
  });
  const rollbackKey = `n06-rollback-${randomUUID()}`;

  await assert.rejects(
    prisma.$transaction(async (tx) => {
      const after = await tx.tenantSubscription.update({
        where: { tenantId: owner.tenantId },
        data: {
          status: "SUSPENDED",
          suspendedAt: new Date(),
          suspensionReason: "forced rollback fixture"
        }
      });

      await enqueueSubscriptionTransitionNotification({
        before,
        after,
        eventType: "SUBSCRIPTION_SUSPENDED",
        idempotencyKey: rollbackKey
      }, tx);

      throw new Error("force n06 subscription rollback");
    }),
    /force n06 subscription rollback/
  );

  const afterRollback = await prisma.tenantSubscription.findUniqueOrThrow({
    where: { tenantId: owner.tenantId }
  });
  assert.equal(afterRollback.status, before.status);
  assert.equal(
    await prisma.notificationConditionState.count({
      where: {
        tenantId: owner.tenantId,
        conditionType: "SUBSCRIPTION_RISK",
        referenceType: "tenant_subscription",
        referenceId: before.id
      }
    }),
    0
  );

  const suspendKey = `n06-suspend-${randomUUID()}`;
  await prisma.$transaction(async (tx) => {
    const current = await tx.tenantSubscription.findUniqueOrThrow({
      where: { tenantId: owner.tenantId }
    });
    const after = await tx.tenantSubscription.update({
      where: { tenantId: owner.tenantId },
      data: {
        status: "SUSPENDED",
        suspendedAt: new Date(),
        suspensionReason: "N06 atomic fixture"
      }
    });
    await enqueueSubscriptionTransitionNotification({
      before: current,
      after,
      eventType: "SUBSCRIPTION_SUSPENDED",
      idempotencyKey: suspendKey
    }, tx);
  });

  const activeRisk = await prisma.notificationConditionState.findUniqueOrThrow({
    where: {
      tenantId_conditionType_referenceType_referenceId: {
        tenantId: owner.tenantId,
        conditionType: "SUBSCRIPTION_RISK",
        referenceType: "tenant_subscription",
        referenceId: before.id
      }
    }
  });
  assert.equal(activeRisk.status, "ACTIVE");
  assert.equal(activeRisk.fingerprint, "SUSPENDED");
  assert.equal(activeRisk.occurrence, 1);
  assert.equal(
    await prisma.notificationOutbox.count({
      where: {
        tenantId: owner.tenantId,
        dedupeKey: `SUBSCRIPTION_RISK:${before.id}:1`
      }
    }),
    1
  );

  const reactivateKey = `n06-reactivate-${randomUUID()}`;
  await prisma.$transaction(async (tx) => {
    const current = await tx.tenantSubscription.findUniqueOrThrow({
      where: { tenantId: owner.tenantId }
    });
    const after = await tx.tenantSubscription.update({
      where: { tenantId: owner.tenantId },
      data: {
        status: "ACTIVE",
        suspendedAt: null,
        suspensionReason: null,
        graceEndsAt: null
      }
    });
    await enqueueSubscriptionTransitionNotification({
      before: current,
      after,
      eventType: "SUBSCRIPTION_REACTIVATED",
      idempotencyKey: reactivateKey
    }, tx);
  });

  const cleared = await prisma.notificationConditionState.findUniqueOrThrow({
    where: {
      tenantId_conditionType_referenceType_referenceId: {
        tenantId: owner.tenantId,
        conditionType: "SUBSCRIPTION_RISK",
        referenceType: "tenant_subscription",
        referenceId: before.id
      }
    }
  });
  assert.equal(cleared.status, "CLEARED");
  assert.equal(
    await prisma.notificationOutbox.count({
      where: {
        tenantId: owner.tenantId,
        dedupeKey: `SUBSCRIPTION_EVENT:SUBSCRIPTION_REACTIVATED:${reactivateKey}`
      }
    }),
    1
  );
});


test("integration: N06 resolved operational alert push is cancelled before provider send", async () => {
  const owner = await registerTenant();
  const notifications = new NotificationsService();

  await notifications.updatePreference({
    tenantId: owner.tenantId,
    userId: owner.userId,
    category: "OPERATIONS",
    pushEnabled: true,
    minimumPriority: "HIGH"
  });
  await notifications.registerDevice({
    tenantId: owner.tenantId,
    userId: owner.userId,
    platform: "ANDROID",
    provider: "EXPO",
    token: `ExpoPushToken[n06-alert-${randomUUID()}]`
  });

  const alert = await prisma.alert.create({
    data: {
      tenantId: owner.tenantId,
      alertType: "N06_TEST_EXCEPTION",
      referenceType: "TEST",
      message: "N06 operational alert stale-delivery fixture",
      severity: "HIGH"
    }
  });

  await operationalAlertNotificationEvaluator.runOnce(500);
  const dedupeKey = `OPERATIONAL_ALERT:${alert.id}`;
  const outbox = await prisma.notificationOutbox.findFirstOrThrow({
    where: { tenantId: owner.tenantId, dedupeKey }
  });

  const claimedOutbox = await claimOutbox(outbox.id);
  const materialized = await notificationOutboxWorker.processRow(claimedOutbox);
  assert.equal(materialized.completed, true);

  const delivery = await prisma.notificationDelivery.findFirstOrThrow({
    where: { outboxId: outbox.id, userId: owner.userId, channel: "PUSH" }
  });

  await prisma.alert.update({
    where: { id: alert.id },
    data: {
      isResolved: true,
      resolvedAt: new Date(),
      resolvedBy: owner.userId
    }
  });

  const claimed = await notificationDeliveryRepository.claimBatch(100);
  assert.equal(claimed.some((row) => row.id === delivery.id), true);

  const push = new N06FakePushProvider();
  const registry: NotificationProviderRegistry = {
    PUSH: push,
    EMAIL: new DisabledNotificationProvider("EMAIL", "UNCONFIGURED_EMAIL"),
    SMS: new DisabledNotificationProvider("SMS", "UNCONFIGURED_SMS"),
    WHATSAPP: new DisabledNotificationProvider("WHATSAPP", "UNCONFIGURED_WHATSAPP")
  };
  const worker = new NotificationDeliveryWorker(registry);
  const result = await worker.processClaimedDelivery(delivery.id);

  assert.equal(result.status, "CANCELLED");
  assert.equal(result.code, "STALE_EVENT");
  assert.equal(push.calls, 0, "resolved operational alert must not reach the provider");

  const refreshed = await prisma.notificationDelivery.findUniqueOrThrow({ where: { id: delivery.id } });
  assert.equal(refreshed.status, "CANCELLED");
  assert.equal(refreshed.lastErrorCode, "STALE_EVENT");
});


test("integration: N06 resolved operational alert is suppressed before inbox materialization", async () => {
  const owner = await registerTenant();
  const alert = await prisma.alert.create({
    data: {
      tenantId: owner.tenantId,
      alertType: "N06_PRE_MATERIALIZE_STALE",
      referenceType: "TEST",
      message: "N06 pre-materialization stale fixture",
      severity: "CRITICAL"
    }
  });

  await operationalAlertNotificationEvaluator.runOnce(500);
  const dedupeKey = `OPERATIONAL_ALERT:${alert.id}`;
  const outbox = await prisma.notificationOutbox.findFirstOrThrow({
    where: { tenantId: owner.tenantId, dedupeKey }
  });

  await prisma.alert.update({
    where: { id: alert.id },
    data: {
      isResolved: true,
      resolvedAt: new Date(),
      resolvedBy: owner.userId
    }
  });

  const claimed = await claimOutbox(outbox.id);
  const result = await notificationOutboxWorker.processRow(claimed);
  assert.equal(result.completed, true);
  assert.equal("suppressed" in result && result.suppressed, true);

  assert.equal(
    await prisma.notification.count({ where: { tenantId: owner.tenantId, dedupeKey } }),
    0,
    "resolved alert must not create a stale inbox notification"
  );
  assert.equal(
    await prisma.notificationDelivery.count({ where: { outboxId: outbox.id } }),
    0,
    "resolved alert must not create delivery rows"
  );

  const refreshed = await prisma.notificationOutbox.findUniqueOrThrow({ where: { id: outbox.id } });
  assert.equal(refreshed.status, "COMPLETED");
});
