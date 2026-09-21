import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import test from "node:test";
import { prisma } from "../../src/core/prisma/client";
import { NotificationsRepository } from "../../src/modules/notifications/repository/notifications.repository";
import { NotificationsService } from "../../src/modules/notifications/service/notifications.service";
import { signAccessToken } from "../../src/modules/auth/utils/jwt";
import { registerTenant } from "../helpers/vendor-test.utils";

const uniqueMobile = () => "6" + Math.floor(100000000 + Math.random() * 900000000).toString();

test("integration: P2A-05 N01 notification API security, targeting, dedupe and unread scale", async () => {
  const owner = await registerTenant();
  const otherTenant = await registerTenant();
  const { request, token, tenantId, userId } = owner;
  const service = new NotificationsService();

  const managerRole = await prisma.role.findFirstOrThrow({ where: { tenantId, name: "Manager" } });

  const plantA = await prisma.plant.create({
    data: {
      tenantId,
      name: `N01 Plant A ${Date.now()}`,
      address: "Plant A",
      state: "Maharashtra",
      district: "Pune",
      status: "ACTIVE"
    }
  });
  const plantB = await prisma.plant.create({
    data: {
      tenantId,
      name: `N01 Plant B ${Date.now()}`,
      address: "Plant B",
      state: "Maharashtra",
      district: "Pune",
      status: "ACTIVE"
    }
  });

  // Owner deliberately has membership only for Plant A. P2C-12/N01 requires
  // Owner to remain tenant-wide, including notifications originating from Plant B.
  await prisma.userPlant.upsert({
    where: { userId_plantId: { userId, plantId: plantA.id } },
    create: { tenantId, userId, plantId: plantA.id, isActive: true },
    update: { isActive: true }
  });

  const manager = await prisma.user.create({
    data: {
      tenantId,
      fullName: "N01 Manager",
      mobile: uniqueMobile(),
      passwordHash: "not-used-in-test",
      roleId: managerRole.id,
      status: "ACTIVE"
    }
  });
  await prisma.userPlant.create({
    data: { tenantId, userId: manager.id, plantId: plantB.id, isActive: true }
  });
  const managerSession = await prisma.session.create({
    data: {
      tenantId,
      userId: manager.id,
      refreshTokenId: `n01-manager-${Date.now()}-${Math.random()}`,
      status: "ACTIVE",
      expiresAt: new Date(Date.now() + 60 * 60 * 1000)
    }
  });
  const managerToken = signAccessToken({
    sub: manager.id,
    tenantId,
    roleId: managerRole.id,
    roleName: "Manager",
    sessionId: managerSession.id
  });

  const inactiveManager = await prisma.user.create({
    data: {
      tenantId,
      fullName: "N01 Inactive Manager",
      mobile: uniqueMobile(),
      passwordHash: "not-used-in-test",
      roleId: managerRole.id,
      status: "INACTIVE"
    }
  });
  await prisma.userPlant.create({
    data: { tenantId, userId: inactiveManager.id, plantId: plantB.id, isActive: true }
  });
  await prisma.notificationDevice.create({
    data: {
      tenantId,
      userId: inactiveManager.id,
      platform: "ANDROID",
      provider: "EXPO",
      token: `ExpoPushToken[n01-inactive-${Date.now()}-${Math.random()}]`,
      enabled: true
    }
  });
  const inactiveDevices = await new NotificationsRepository().listEnabledDevices(tenantId, [inactiveManager.id]);
  assert.equal(inactiveDevices.length, 0, "Enabled device rows for inactive/deleted users must not be selected");

  const plantNotificationId = await service.publish({
    tenantId,
    plantId: plantB.id,
    eventType: "N01_PLANT_TARGET",
    category: "SYSTEM",
    title: "Plant B needs attention",
    message: "N01 plant targeting fixture",
    priority: "NORMAL",
    roleNames: ["Owner", "Manager"],
    includeActor: true,
    dedupeKey: `N01_PLANT_TARGET:${plantB.id}:${Date.now()}`
  });
  assert.ok(plantNotificationId);

  const plantRecipients = await prisma.notificationRecipient.findMany({
    where: { notificationId: plantNotificationId! },
    select: { userId: true }
  });
  const plantRecipientIds = new Set(plantRecipients.map((row) => row.userId));
  assert.equal(plantRecipientIds.has(userId), true, "Owner must receive Plant B notification despite only Plant A membership");
  assert.equal(plantRecipientIds.has(manager.id), true, "Plant B Manager should receive Plant B notification");
  assert.equal(plantRecipientIds.has(inactiveManager.id), false, "Inactive user must not receive notifications");
  assert.equal(plantRecipientIds.has(otherTenant.userId), false, "Other tenant user must never receive notification");

  const ownerOnlyId = await service.publish({
    tenantId,
    eventType: "N01_OWNER_ONLY",
    category: "SYSTEM",
    title: "Owner only",
    message: "N01 BOLA fixture",
    priority: "NORMAL",
    roleNames: ["Owner"],
    includeActor: true,
    dedupeKey: `N01_OWNER_ONLY:${Date.now()}:${Math.random()}`
  });
  assert.ok(ownerOnlyId);

  // Same-tenant BOLA: a Manager cannot mutate an Owner-only notification by guessed ID.
  const sameTenantBola = await request
    .patch(`/api/v1/notifications/${ownerOnlyId}/read`)
    .set("Authorization", `Bearer ${managerToken}`);
  assert.equal(sameTenantBola.status, 404);
  assert.equal(sameTenantBola.body.error.code, "NOTIFICATION_NOT_FOUND");

  // Cross-tenant BOLA: another tenant's Owner cannot mutate the notification.
  const crossTenantBola = await otherTenant.request
    .patch(`/api/v1/notifications/${ownerOnlyId}/read`)
    .set("Authorization", `Bearer ${otherTenant.token}`);
  assert.equal(crossTenantBola.status, 404);
  assert.equal(crossTenantBola.body.error.code, "NOTIFICATION_NOT_FOUND");

  // Owner read/unread mutations are idempotent and remain scoped to their recipient row.
  for (const endpoint of ["read", "read", "unread", "unread"]) {
    const response = await request
      .patch(`/api/v1/notifications/${ownerOnlyId}/${endpoint}`)
      .set("Authorization", `Bearer ${token}`);
    assert.equal(response.status, 200);
  }

  // Validation prevents malformed UUID/raw-SQL casts and unbounded/unknown list input.
  const malformedId = await request
    .patch("/api/v1/notifications/not-a-uuid/read")
    .set("Authorization", `Bearer ${token}`);
  assert.equal(malformedId.status, 422);
  assert.equal(malformedId.body.error.code, "VALIDATION_ERROR");

  const invalidStatus = await request
    .get("/api/v1/notifications?status=everything")
    .set("Authorization", `Bearer ${token}`);
  assert.equal(invalidStatus.status, 422);

  const oversizedPage = await request
    .get("/api/v1/notifications?pageSize=51")
    .set("Authorization", `Bearer ${token}`);
  assert.equal(oversizedPage.status, 422);

  // Concurrent publication of one logical event creates exactly one Notification.
  const dedupeKey = `N01_DEDUPE:${Date.now()}:${Math.random()}`;
  const publishInput = {
    tenantId,
    eventType: "N01_DEDUPE",
    category: "SYSTEM",
    title: "Dedupe",
    message: "Exactly once logical inbox event",
    priority: "NORMAL" as const,
    roleNames: ["Owner"],
    includeActor: true,
    dedupeKey
  };
  const concurrent = await Promise.all([
    service.publish(publishInput),
    service.publish(publishInput)
  ]);
  assert.equal(concurrent.filter(Boolean).length, 1);
  assert.equal(await prisma.notification.count({ where: { tenantId, dedupeKey } }), 1);

  const secondOwnerEvent = await service.publish({
    tenantId,
    eventType: "N01_MARK_ALL",
    category: "SYSTEM",
    title: "Mark all fixture",
    message: "Unread fixture",
    priority: "NORMAL",
    roleNames: ["Owner"],
    includeActor: true,
    dedupeKey: `N01_MARK_ALL:${Date.now()}:${Math.random()}`
  });
  assert.ok(secondOwnerEvent);

  const markAll = await request
    .post("/api/v1/notifications/mark-all-read")
    .set("Authorization", `Bearer ${token}`)
    .send({});
  assert.equal(markAll.status, 200);
  assert.equal(markAll.body.data.unreadCount, 0);

  // Prove unread counting remains exact above the visual 99+ threshold.
  const bulkNotifications = Array.from({ length: 105 }, (_, index) => ({
    id: randomUUID(),
    tenantId,
    eventType: "N01_BULK",
    category: "SYSTEM",
    title: `Bulk ${index}`,
    message: "Unread scale fixture",
    priority: "NORMAL",
    dedupeKey: `N01_BULK:${Date.now()}:${index}:${Math.random()}`
  }));
  await prisma.notification.createMany({ data: bulkNotifications });
  await prisma.notificationRecipient.createMany({
    data: bulkNotifications.map((row) => ({
      id: randomUUID(),
      tenantId,
      notificationId: row.id,
      userId
    }))
  });

  const unread = await request
    .get("/api/v1/notifications/unread-count")
    .set("Authorization", `Bearer ${token}`);
  assert.equal(unread.status, 200);
  assert.ok(unread.body.data.unreadCount >= 105);
});
