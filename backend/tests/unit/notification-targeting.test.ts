import assert from "node:assert/strict";
import test from "node:test";
import { buildNotificationRecipientWhere } from "../../src/modules/notifications/service/notification-targeting";

test("notification targeting is tenant scoped and suppresses the actor by default", () => {
  const where = buildNotificationRecipientWhere({
    tenantId: "tenant-a",
    actorUserId: "actor-a",
    roleNames: ["Owner", "Manager"]
  });

  assert.deepEqual(where, {
    tenantId: "tenant-a",
    status: "ACTIVE",
    deletedAt: null,
    id: { not: "actor-a" },
    AND: [
      { OR: [{ role: { name: { in: ["Owner", "Manager"] } } }] }
    ]
  });
});

test("notification targeting applies plant membership and only permits membership-less Owners globally", () => {
  const where = buildNotificationRecipientWhere({
    tenantId: "tenant-a",
    plantId: "plant-1",
    roleNames: ["Supervisor"]
  });

  assert.deepEqual(where, {
    tenantId: "tenant-a",
    status: "ACTIVE",
    deletedAt: null,
    AND: [
      { OR: [{ role: { name: { in: ["Supervisor"] } } }] },
      { OR: [
        { memberships: { some: { plantId: "plant-1", isActive: true } } },
        {
          AND: [
            { role: { name: "Owner" } },
            { memberships: { none: { isActive: true } } }
          ]
        }
      ] }
    ]
  });
});

test("notification targeting can include involved users and explicitly include the actor", () => {
  const where = buildNotificationRecipientWhere({
    tenantId: "tenant-a",
    actorUserId: "actor-a",
    includeActor: true,
    roleNames: [],
    involvedUserIds: ["receiver-a"]
  });

  assert.deepEqual(where, {
    tenantId: "tenant-a",
    status: "ACTIVE",
    deletedAt: null,
    AND: [
      { OR: [{ id: { in: ["receiver-a"] } }] }
    ]
  });
});

test("notification targeting refuses an empty server-side audience", () => {
  assert.equal(buildNotificationRecipientWhere({ tenantId: "tenant-a", roleNames: [] }), null);
});
