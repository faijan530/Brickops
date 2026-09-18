import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import test from "node:test";
import { prisma } from "../../src/core/prisma/client";
import type { NotificationOutboxWorkerRow } from "../../src/modules/notifications/repository/notification-outbox.repository";
import { lowStockNotificationEvaluator } from "../../src/modules/notifications/service/low-stock-notification.evaluator";
import { notificationOutboxWorker } from "../../src/modules/notifications/service/notification-outbox.worker";
import { subscriptionRiskNotificationEvaluator } from "../../src/modules/notifications/service/subscription-risk-notification.evaluator";
import { registerTenant } from "../helpers/vendor-test.utils";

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
