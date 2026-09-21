import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import test from "node:test";
import { prisma } from "../../src/core/prisma/client";
import type { NotificationOutboxWorkerRow } from "../../src/modules/notifications/repository/notification-outbox.repository";
import { lowStockNotificationEvaluator } from "../../src/modules/notifications/service/low-stock-notification.evaluator";
import { notificationOutboxWorker } from "../../src/modules/notifications/service/notification-outbox.worker";
import { registerTenant } from "../helpers/vendor-test.utils";

async function claimOutboxById(id: string) {
  const rows = await prisma.$queryRaw<NotificationOutboxWorkerRow[]>`
    UPDATE "NotificationOutbox"
    SET
      "status" = 'PROCESSING'::"NotificationOutboxStatus",
      "attempts" = "attempts" + 1,
      "updatedAt" = CURRENT_TIMESTAMP
    WHERE "id" = ${id}::uuid
      AND "status" = 'PENDING'::"NotificationOutboxStatus"
    RETURNING
      "id", "tenantId", "eventCode", "aggregateType", "aggregateId",
      "payload", "status"::text AS "status", "attempts", "availableAt",
      "processedAt", "lastErrorCode", "dedupeKey", "createdAt", "updatedAt"
  `;
  assert.equal(rows.length, 1);
  return rows[0];
}

test("integration: N07 actionable condition reaches authorized inbox and read lifecycle", async () => {
  const owner = await registerTenant();
  const suffix = randomUUID().slice(0, 8);

  const plant = await prisma.plant.create({
    data: {
      tenantId: owner.tenantId,
      name: `N07 Plant ${suffix}`,
      address: "N07 notification E2E",
      state: "Maharashtra",
      district: "Pune",
      status: "ACTIVE"
    }
  });
  const unit = await prisma.unit.create({
    data: {
      tenantId: owner.tenantId,
      name: `N07 Unit ${suffix}`,
      code: `N7${suffix.slice(-6)}`,
      status: "ACTIVE"
    }
  });
  const material = await prisma.materialType.create({
    data: {
      tenantId: owner.tenantId,
      name: `N07 Material ${suffix}`,
      unitId: unit.id,
      status: "ACTIVE"
    }
  });
  const stock = await prisma.materialStock.create({
    data: {
      tenantId: owner.tenantId,
      plantId: plant.id,
      materialId: material.id,
      unitId: unit.id,
      currentQuantity: 2,
      lowStockThreshold: 10
    }
  });

  await lowStockNotificationEvaluator.runOnce(500);

  const outbox = await prisma.notificationOutbox.findFirstOrThrow({
    where: {
      tenantId: owner.tenantId,
      dedupeKey: `LOW_STOCK:${stock.id}:1`
    }
  });
  const claimed = await claimOutboxById(outbox.id);
  const processed = await notificationOutboxWorker.processRow(claimed);
  assert.equal(processed.completed, true);

  const unreadBefore = await owner.request
    .get("/api/v1/notifications/unread-count")
    .set("Authorization", `Bearer ${owner.token}`);
  assert.equal(unreadBefore.status, 200);
  const beforeCount = Number(unreadBefore.body.data.unreadCount);
  assert.ok(beforeCount >= 1);

  const list = await owner.request
    .get("/api/v1/notifications?status=unread&page=1&pageSize=50")
    .set("Authorization", `Bearer ${owner.token}`);
  assert.equal(list.status, 200);

  const row = list.body.data.rows.find((item: any) =>
    item.eventType === "LOW_STOCK" && item.referenceId === stock.id
  );
  assert.ok(row, "owner should receive the low-stock notification");
  assert.equal(row.readAt, null);
  assert.equal(row.webPath, "/dashboard/inventory");
  assert.equal(row.mobilePath, "/inventory");

  const read = await owner.request
    .patch(`/api/v1/notifications/${row.id}/read`)
    .set("Authorization", `Bearer ${owner.token}`);
  assert.equal(read.status, 200);
  assert.equal(read.body.data.read, true);
  assert.equal(Number(read.body.data.unreadCount), beforeCount - 1);

  const unreadAfter = await owner.request
    .get("/api/v1/notifications/unread-count")
    .set("Authorization", `Bearer ${owner.token}`);
  assert.equal(unreadAfter.status, 200);
  assert.equal(Number(unreadAfter.body.data.unreadCount), beforeCount - 1);

  const unreadListAfter = await owner.request
    .get("/api/v1/notifications?status=unread&page=1&pageSize=50")
    .set("Authorization", `Bearer ${owner.token}`);
  assert.equal(unreadListAfter.status, 200);
  assert.equal(
    unreadListAfter.body.data.rows.some((item: any) => item.id === row.id),
    false,
    "read notification must leave the unread view"
  );
});
