import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import test from "node:test";
import { prisma } from "../../src/core/prisma/client";
import { notificationOutboxService } from "../../src/modules/notifications/service/notification-outbox.service";
import { registerTenant } from "../helpers/vendor-test.utils";

type OutboxLookup = {
  id: string;
  tenantId: string;
  dedupeKey: string;
  status: string;
  attempts: number;
};

async function findOutbox(tenantId: string, dedupeKey: string) {
  const rows = await prisma.$queryRaw<OutboxLookup[]>\`
    SELECT
      "id", "tenantId", "dedupeKey",
      "status"::text AS "status", "attempts"
    FROM "NotificationOutbox"
    WHERE "tenantId" = \${tenantId}::uuid
      AND "dedupeKey" = \${dedupeKey}
  \`;
  return rows;
}

test("integration: N04 outbox commits atomically, rolls back and deduplicates", async () => {
  const owner = await registerTenant();
  const { tenantId, userId } = owner;

  const rollbackDedupe = \`N04_ROLLBACK:\${randomUUID()}\`;
  const rollbackAction = \`N04_ROLLBACK_\${randomUUID()}\`;

  await assert.rejects(
    prisma.$transaction(async (tx) => {
      await tx.auditLog.create({
        data: {
          tenantId,
          userId,
          action: rollbackAction,
          entityType: "notification_outbox_test",
          entityId: randomUUID()
        }
      });

      await notificationOutboxService.enqueue({
        tenantId,
        eventCode: "N04_ROLLBACK_EVENT",
        aggregateType: "TEST",
        aggregateId: randomUUID(),
        dedupeKey: rollbackDedupe,
        payload: { reason: "rollback fixture" }
      }, tx);

      throw new Error("force transaction rollback");
    }),
    /force transaction rollback/
  );

  assert.equal(
    await prisma.auditLog.count({ where: { tenantId, action: rollbackAction } }),
    0,
    "business-side transaction write must roll back"
  );
  assert.equal(
    (await findOutbox(tenantId, rollbackDedupe)).length,
    0,
    "outbox row must roll back with the same transaction"
  );

  const commitDedupe = \`N04_COMMIT:\${randomUUID()}\`;
  const commitAction = \`N04_COMMIT_\${randomUUID()}\`;
  const aggregateId = randomUUID();

  const committed = await prisma.$transaction(async (tx) => {
    const audit = await tx.auditLog.create({
      data: {
        tenantId,
        userId,
        action: commitAction,
        entityType: "notification_outbox_test",
        entityId: aggregateId
      }
    });

    const outbox = await notificationOutboxService.enqueue({
      tenantId,
      eventCode: "N04_COMMIT_EVENT",
      aggregateType: "TEST",
      aggregateId,
      dedupeKey: commitDedupe,
      payload: { auditId: audit.id, kind: "atomic fixture" }
    }, tx);

    return { auditId: audit.id, outboxId: outbox.id };
  });

  assert.ok(await prisma.auditLog.findUnique({ where: { id: committed.auditId } }));
  const committedRows = await findOutbox(tenantId, commitDedupe);
  assert.equal(committedRows.length, 1);
  assert.equal(committedRows[0].id, committed.outboxId);
  assert.equal(committedRows[0].status, "PENDING");
  assert.equal(committedRows[0].attempts, 0);

  const concurrentDedupe = \`N04_DEDUPE:\${randomUUID()}\`;
  const concurrentInput = {
    tenantId,
    eventCode: "N04_DEDUPE_EVENT",
    aggregateType: "TEST",
    aggregateId: randomUUID(),
    dedupeKey: concurrentDedupe,
    payload: { kind: "dedupe fixture" }
  };

  const [first, second, third] = await Promise.all([
    notificationOutboxService.enqueue(concurrentInput),
    notificationOutboxService.enqueue(concurrentInput),
    notificationOutboxService.enqueue(concurrentInput)
  ]);

  assert.equal(first.id, second.id);
  assert.equal(second.id, third.id);
  const dedupedRows = await findOutbox(tenantId, concurrentDedupe);
  assert.equal(dedupedRows.length, 1, "same tenant + dedupe key must create exactly one outbox row");

  // Tenant scope is part of uniqueness: an identical dedupe key in another tenant
  // is a separate event and cannot overwrite/read the first tenant's event.
  const other = await registerTenant();
  const otherRow = await notificationOutboxService.enqueue({
    ...concurrentInput,
    tenantId: other.tenantId
  });
  assert.notEqual(otherRow.id, first.id);
  assert.equal((await findOutbox(other.tenantId, concurrentDedupe)).length, 1);
  assert.equal((await findOutbox(tenantId, concurrentDedupe)).length, 1);

  // Payload cannot carry an alternate tenant identity that could override row scope.
  await assert.rejects(
    notificationOutboxService.enqueue({
      ...concurrentInput,
      dedupeKey: \`N04_CROSS_TENANT_PAYLOAD:\${randomUUID()}\`,
      payload: { nested: { tenantId: other.tenantId } }
    }),
    (error: unknown) => Boolean(
      error
      && typeof error === "object"
      && "code" in error
      && (error as { code?: string }).code === "NOTIFICATION_OUTBOX_PAYLOAD_FORBIDDEN"
    )
  );
});
