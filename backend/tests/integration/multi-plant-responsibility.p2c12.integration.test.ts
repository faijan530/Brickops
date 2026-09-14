import test from "node:test";
import assert from "node:assert/strict";
import { prisma } from "../../src/core/prisma/client";
import { signAccessToken } from "../../src/modules/auth/utils/jwt";
import { registerTenant } from "../helpers/vendor-test.utils";

const uniqueMobile = () => "8" + Math.floor(100000000 + Math.random() * 900000000).toString();

test("integration: P2C-12 multi-plant responsibility, scope and activity security", async () => {
  const owner = await registerTenant();
  const { request, token, tenantId, userId } = owner;

  const ownerRole = await prisma.role.findFirstOrThrow({ where: { tenantId, name: "Owner" } });
  const managerRole = await prisma.role.findFirstOrThrow({ where: { tenantId, name: "Manager" } });
  const supervisorRole = await prisma.role.findFirstOrThrow({ where: { tenantId, name: "Supervisor" } });
  const accountantRole = await prisma.role.findFirstOrThrow({ where: { tenantId, name: "Accountant" } });

  const plantA = await prisma.plant.create({
    data: {
      tenantId,
      name: `P2C12 Plant A ${Date.now()}`,
      address: "Plant A industrial area",
      state: "Madhya Pradesh",
      district: "Rewa",
      status: "ACTIVE"
    }
  });
  const plantB = await prisma.plant.create({
    data: {
      tenantId,
      name: `P2C12 Plant B ${Date.now()}`,
      address: "Plant B industrial area",
      state: "Madhya Pradesh",
      district: "Satna",
      status: "ACTIVE"
    }
  });

  const manager = await prisma.user.create({
    data: {
      tenantId,
      fullName: "P2C12 Plant Manager",
      mobile: uniqueMobile(),
      passwordHash: "not-used-in-test",
      roleId: managerRole.id,
      status: "ACTIVE"
    }
  });
  await prisma.userPlant.create({ data: { tenantId, userId: manager.id, plantId: plantA.id, isActive: true } });

  const supervisor = await prisma.user.create({
    data: {
      tenantId,
      fullName: "P2C12 Supervisor",
      mobile: uniqueMobile(),
      passwordHash: "not-used-in-test",
      roleId: supervisorRole.id,
      status: "ACTIVE"
    }
  });

  const accountant = await prisma.user.create({
    data: {
      tenantId,
      fullName: "P2C12 Accountant",
      mobile: uniqueMobile(),
      passwordHash: "not-used-in-test",
      roleId: accountantRole.id,
      status: "ACTIVE"
    }
  });

  const inactiveOwner = await prisma.user.create({
    data: {
      tenantId,
      fullName: "P2C12 Inactive Owner",
      mobile: uniqueMobile(),
      passwordHash: "not-used-in-test",
      roleId: ownerRole.id,
      status: "INACTIVE"
    }
  });

  const deletedOwner = await prisma.user.create({
    data: {
      tenantId,
      fullName: "P2C12 Deleted Owner",
      mobile: uniqueMobile(),
      passwordHash: "not-used-in-test",
      roleId: ownerRole.id,
      status: "ACTIVE",
      deletedAt: new Date()
    }
  });

  const responsible = await prisma.user.create({
    data: {
      tenantId,
      fullName: "P2C12 Responsible User",
      mobile: uniqueMobile(),
      passwordHash: "not-used-in-test",
      roleId: ownerRole.id,
      status: "ACTIVE"
    }
  });

  const managerSession = await prisma.session.create({
    data: {
      tenantId,
      userId: manager.id,
      refreshTokenId: `p2c12-manager-${Date.now()}`,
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

  // Owner keeps tenant-wide plant visibility.
  const ownerPlants = await request.get("/api/v1/plants").set("Authorization", `Bearer ${token}`);
  assert.equal(ownerPlants.status, 200);
  assert.ok(ownerPlants.body.data.some((plant: any) => plant.id === plantA.id));
  assert.ok(ownerPlants.body.data.some((plant: any) => plant.id === plantB.id));

  // Non-owner plant list is restricted to active UserPlant membership.
  const managerPlants = await request.get("/api/v1/plants").set("Authorization", `Bearer ${managerToken}`);
  assert.equal(managerPlants.status, 200);
  assert.ok(managerPlants.body.data.some((plant: any) => plant.id === plantA.id));
  assert.equal(managerPlants.body.data.some((plant: any) => plant.id === plantB.id), false);

  // Owner assigns a responsible person; membership is granted/reactivated atomically.
  const assign = await request
    .patch(`/api/v1/plants/${plantA.id}`)
    .set("Authorization", `Bearer ${token}`)
    .send({ responsibleUserId: responsible.id });
  assert.equal(assign.status, 200);
  assert.equal(assign.body.data.responsibleUser.id, responsible.id);

  const responsibilityMembership = await prisma.userPlant.findUnique({
    where: { userId_plantId: { userId: responsible.id, plantId: plantA.id } }
  });
  assert.ok(responsibilityMembership);
  assert.equal(responsibilityMembership.isActive, true);

  const responsibilityAudit = await prisma.auditLog.findFirst({
    where: { tenantId, action: "PLANT_RESPONSIBLE_CHANGED", entityId: plantA.id },
    orderBy: { createdAt: "desc" }
  });
  assert.ok(responsibilityAudit);
  assert.equal(responsibilityAudit.plantId, plantA.id);

  // A responsible person cannot be deactivated until responsibility is reassigned/cleared.
  const blockedDeactivation = await request
    .patch(`/api/v1/staff/${responsible.id}/status`)
    .set("Authorization", `Bearer ${token}`)
    .send({ status: "INACTIVE" });
  assert.equal(blockedDeactivation.status, 400);
  assert.equal(blockedDeactivation.body.error.code, "RESPONSIBLE_STAFF_DEACTIVATION_RESTRICTED");

  // Unassigning responsibility does not silently remove the previous person's plant access.
  const unassign = await request
    .patch(`/api/v1/plants/${plantA.id}`)
    .set("Authorization", `Bearer ${token}`)
    .send({ responsibleUserId: null });
  assert.equal(unassign.status, 200);
  assert.equal(unassign.body.data.responsibleUser, null);

  const preservedMembership = await prisma.userPlant.findUnique({
    where: { userId_plantId: { userId: responsible.id, plantId: plantA.id } }
  });
  assert.equal(preservedMembership?.isActive, true);

  // Once responsibility is cleared, normal Staff deactivation succeeds and its real audit action is user-facing.
  const deactivated = await request
    .patch(`/api/v1/staff/${responsible.id}/status`)
    .set("Authorization", `Bearer ${token}`)
    .send({ status: "INACTIVE" });
  assert.equal(deactivated.status, 200);
  assert.equal(deactivated.body.data.status, "INACTIVE");

  const staffActivity = await request
    .get("/api/v1/activity?category=STAFF&pageSize=100")
    .set("Authorization", `Bearer ${token}`);
  assert.equal(staffActivity.status, 200);
  assert.ok(staffActivity.body.data.rows.some((row: any) => row.action === "STAFF_DEACTIVATED"));

  // Responsibility management is Owner-only; Managers cannot bypass it on an assigned plant.
  const managerResponsibility = await request
    .patch(`/api/v1/plants/${plantA.id}`)
    .set("Authorization", `Bearer ${managerToken}`)
    .send({ responsibleUserId: responsible.id });
  assert.equal(managerResponsibility.status, 403);
  assert.equal(managerResponsibility.body.error.code, "PLANT_RESPONSIBILITY_FORBIDDEN");

  // Manager cannot PATCH another plant by guessing its ID.
  const managerIdor = await request
    .patch(`/api/v1/plants/${plantB.id}`)
    .set("Authorization", `Bearer ${managerToken}`)
    .send({ name: `Should Not Update ${Date.now()}` });
  assert.equal(managerIdor.status, 403);
  assert.equal(managerIdor.body.error.code, "PLANT_ACCESS_FORBIDDEN");

  // Cross-tenant responsible user IDs are rejected.
  const otherTenant = await registerTenant();
  const crossTenant = await request
    .patch(`/api/v1/plants/${plantA.id}`)
    .set("Authorization", `Bearer ${token}`)
    .send({ responsibleUserId: otherTenant.userId });
  assert.equal(crossTenant.status, 400);
  assert.equal(crossTenant.body.error.code, "RESPONSIBLE_USER_INVALID");

  // Responsibility Negative Tests: Manager, Supervisor, Accountant, Inactive, Deleted, Malformed must be rejected
  const rejectManager = await request
    .patch(`/api/v1/plants/${plantA.id}`)
    .set("Authorization", `Bearer ${token}`)
    .send({ responsibleUserId: manager.id });
  assert.equal(rejectManager.status, 400);
  assert.equal(rejectManager.body.error.code, "RESPONSIBLE_USER_INVALID");

  const rejectSupervisor = await request
    .patch(`/api/v1/plants/${plantA.id}`)
    .set("Authorization", `Bearer ${token}`)
    .send({ responsibleUserId: supervisor.id });
  assert.equal(rejectSupervisor.status, 400);
  assert.equal(rejectSupervisor.body.error.code, "RESPONSIBLE_USER_INVALID");

  const rejectAccountant = await request
    .patch(`/api/v1/plants/${plantA.id}`)
    .set("Authorization", `Bearer ${token}`)
    .send({ responsibleUserId: accountant.id });
  assert.equal(rejectAccountant.status, 400);
  assert.equal(rejectAccountant.body.error.code, "RESPONSIBLE_USER_INVALID");

  const rejectInactive = await request
    .patch(`/api/v1/plants/${plantA.id}`)
    .set("Authorization", `Bearer ${token}`)
    .send({ responsibleUserId: inactiveOwner.id });
  assert.equal(rejectInactive.status, 400);
  assert.equal(rejectInactive.body.error.code, "RESPONSIBLE_USER_INVALID");

  const rejectDeleted = await request
    .patch(`/api/v1/plants/${plantA.id}`)
    .set("Authorization", `Bearer ${token}`)
    .send({ responsibleUserId: deletedOwner.id });
  assert.equal(rejectDeleted.status, 400);
  assert.equal(rejectDeleted.body.error.code, "RESPONSIBLE_USER_INVALID");

  const rejectMalformed = await request
    .patch(`/api/v1/plants/${plantA.id}`)
    .set("Authorization", `Bearer ${token}`)
    .send({ responsibleUserId: "not-a-valid-uuid" });
  assert.equal(rejectMalformed.status, 422);
  assert.equal(rejectMalformed.body.error.code, "VALIDATION_ERROR");

  // Central DB trigger attributes new business audit rows to their plant without changing transaction repositories.
  const audit = await prisma.auditLog.create({
    data: {
      tenantId,
      userId,
      action: "PLANT_UPDATED",
      entityType: "plant",
      entityId: plantA.id,
      newValue: { secretTechnicalField: "must-not-be-returned" }
    }
  });
  const attributedAudit = await prisma.auditLog.findUniqueOrThrow({ where: { id: audit.id } });
  assert.equal(attributedAudit.plantId, plantA.id);

  const activity = await request
    .get(`/api/v1/activity?plantId=${plantA.id}&pageSize=100`)
    .set("Authorization", `Bearer ${token}`);
  assert.equal(activity.status, 200);
  const activityRow = activity.body.data.rows.find((row: any) => row.id === audit.id);
  assert.ok(activityRow);
  assert.equal(activityRow.plant.id, plantA.id);
  assert.equal(activityRow.actor.id, userId);
  assert.equal("newValue" in activityRow, false);
  assert.equal("oldValue" in activityRow, false);
  assert.equal(JSON.stringify(activityRow).includes("secretTechnicalField"), false);

  const actors = await request
    .get(`/api/v1/activity/actors?plantId=${plantA.id}`)
    .set("Authorization", `Bearer ${token}`);
  assert.equal(actors.status, 200);
  assert.ok(actors.body.data.some((actor: any) => actor.id === userId));

  // Non-owner activity scope rejects cross-plant IDOR.
  const managerActivityIdor = await request
    .get(`/api/v1/activity?plantId=${plantB.id}`)
    .set("Authorization", `Bearer ${managerToken}`);
  assert.equal(managerActivityIdor.status, 403);
  assert.equal(managerActivityIdor.body.error.code, "PLANT_ACCESS_FORBIDDEN");

  // Re-activate and re-assign responsibility to test staff deactivation safety guard
  await request
    .patch(`/api/v1/staff/${responsible.id}/status`)
    .set("Authorization", `Bearer ${token}`)
    .send({ status: "ACTIVE" });

  const reassign = await request
    .patch(`/api/v1/plants/${plantA.id}`)
    .set("Authorization", `Bearer ${token}`)
    .send({ responsibleUserId: responsible.id });
  assert.equal(reassign.status, 200);

  // Attempting to deactivate primary responsible person must be blocked
  const blockDeactivate = await request
    .patch(`/api/v1/staff/${responsible.id}/status`)
    .set("Authorization", `Bearer ${token}`)
    .send({ status: "INACTIVE" });
  assert.equal(blockDeactivate.status, 400);
  assert.equal(blockDeactivate.body.error.code, "RESPONSIBLE_STAFF_DEACTIVATION_RESTRICTED");

  // Attempting to remove plant membership while still responsible person must be blocked
  const blockPlantRemoval = await request
    .patch(`/api/v1/staff/${responsible.id}`)
    .set("Authorization", `Bearer ${token}`)
    .send({ plantIds: [plantB.id] });
  assert.equal(blockPlantRemoval.status, 400);
  assert.equal(blockPlantRemoval.body.error.code, "STAFF_RESPONSIBLE_PLANT_REMOVAL_RESTRICTED");

  // Clearing responsibility unblocks deactivation
  const clearAgain = await request
    .patch(`/api/v1/plants/${plantA.id}`)
    .set("Authorization", `Bearer ${token}`)
    .send({ responsibleUserId: null });
  assert.equal(clearAgain.status, 200);

  const succeedDeactivate = await request
    .patch(`/api/v1/staff/${responsible.id}/status`)
    .set("Authorization", `Bearer ${token}`)
    .send({ status: "INACTIVE" });
  assert.equal(succeedDeactivate.status, 200);
  assert.equal(succeedDeactivate.body.data.status, "INACTIVE");
});
