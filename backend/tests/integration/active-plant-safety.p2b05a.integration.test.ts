import assert from "node:assert/strict";
import test from "node:test";
import { prisma } from "../../src/core/prisma/client";
import { signAccessToken } from "../../src/modules/auth/utils/jwt";
import { registerTenant, randomMobile } from "../helpers/vendor-test.utils";

async function createPlant(
  owner: Awaited<ReturnType<typeof registerTenant>>,
  suffix: string
) {
  const response = await owner.request
    .post("/api/v1/plants")
    .set("Authorization", `Bearer ${owner.token}`)
    .send({
      name: `A05 Plant ${suffix} ${Date.now()}`,
      address: `${suffix} Industrial Area`,
      state: "Maharashtra",
      district: "Pune"
    });

  assert.equal(response.status, 201, JSON.stringify(response.body));
  return response.body.data as { id: string };
}

test("integration: A05 active-plant invalidation and explicit reselection are fail-closed", async () => {
  const owner = await registerTenant();
  const plantA = await createPlant(owner, "A");
  const plantB = await createPlant(owner, "B");

  const managerRole = await prisma.role.findFirstOrThrow({
    where: { tenantId: owner.tenantId, name: "Manager" }
  });
  const manager = await prisma.user.create({
    data: {
      tenantId: owner.tenantId,
      fullName: "A05 Manager",
      mobile: randomMobile(),
      passwordHash: "not-used-by-token-test",
      roleId: managerRole.id,
      status: "ACTIVE"
    }
  });

  await prisma.userPlant.createMany({
    data: [
      { tenantId: owner.tenantId, userId: manager.id, plantId: plantA.id, isActive: true },
      { tenantId: owner.tenantId, userId: manager.id, plantId: plantB.id, isActive: true }
    ]
  });

  const managerSession = await prisma.session.create({
    data: {
      tenantId: owner.tenantId,
      userId: manager.id,
      refreshTokenId: `a05-manager-${Date.now()}`,
      activePlantId: plantA.id,
      status: "ACTIVE",
      expiresAt: new Date(Date.now() + 60 * 60 * 1000)
    }
  });
  const managerToken = signAccessToken({
    sub: manager.id,
    tenantId: owner.tenantId,
    roleId: managerRole.id,
    roleName: "Manager",
    activePlantId: plantA.id,
    sessionId: managerSession.id
  });

  const initial = await owner.request
    .get("/api/v1/auth/session/active-plant")
    .set("Authorization", `Bearer ${managerToken}`);
  assert.equal(initial.status, 200, JSON.stringify(initial.body));
  assert.equal(initial.body.data.activePlantId, plantA.id);
  assert.equal(initial.body.data.plantReselectionRequired, false);

  // Access removed mid-session: the next protected request must fail closed and
  // the canonical session must forget the stale plant.
  await prisma.userPlant.delete({
    where: { userId_plantId: { userId: manager.id, plantId: plantA.id } }
  });

  const afterRemoval = await owner.request
    .get("/api/v1/tenants/me")
    .set("Authorization", `Bearer ${managerToken}`);
  assert.equal(afterRemoval.status, 409, JSON.stringify(afterRemoval.body));
  assert.equal(afterRemoval.body.error.code, "ACTIVE_PLANT_RESELECTION_REQUIRED");

  const cleared = await prisma.session.findUniqueOrThrow({
    where: { id: managerSession.id },
    select: { activePlantId: true, plantReselectionRequired: true }
  });
  assert.equal(cleared.activePlantId, null);
  assert.equal(cleared.plantReselectionRequired, true);

  const selectRemaining = await owner.request
    .put("/api/v1/auth/session/active-plant")
    .set("Authorization", `Bearer ${managerToken}`)
    .send({ activePlantId: plantB.id });
  assert.equal(selectRemaining.status, 200, JSON.stringify(selectRemaining.body));
  assert.equal(selectRemaining.body.data.activePlantId, plantB.id);
  assert.equal(selectRemaining.body.data.plantReselectionRequired, false);

  const afterReselection = await owner.request
    .get("/api/v1/tenants/me")
    .set("Authorization", `Bearer ${managerToken}`);
  assert.equal(afterReselection.status, 200, JSON.stringify(afterReselection.body));

  // A non-Owner with zero memberships never becomes tenant-wide.
  await prisma.userPlant.delete({
    where: { userId_plantId: { userId: manager.id, plantId: plantB.id } }
  });
  const zeroMembershipSelection = await owner.request
    .put("/api/v1/auth/session/active-plant")
    .set("Authorization", `Bearer ${managerToken}`)
    .send({ activePlantId: plantA.id });
  assert.equal(zeroMembershipSelection.status, 403, JSON.stringify(zeroMembershipSelection.body));
  assert.equal(zeroMembershipSelection.body.error.code, "PLANT_ACCESS_FORBIDDEN");

  // Owner remains explicitly tenant-wide even if a UserPlant row is absent.
  await prisma.userPlant.deleteMany({
    where: { tenantId: owner.tenantId, userId: owner.userId, plantId: plantB.id }
  });
  const ownerSelect = await owner.request
    .put("/api/v1/auth/session/active-plant")
    .set("Authorization", `Bearer ${owner.token}`)
    .send({ activePlantId: plantB.id });
  assert.equal(ownerSelect.status, 200, JSON.stringify(ownerSelect.body));
  assert.equal(ownerSelect.body.data.activePlantId, plantB.id);

  // Plant inactivation proactively invalidates every session currently using it.
  await prisma.userPlant.createMany({
    data: [
      { tenantId: owner.tenantId, userId: manager.id, plantId: plantA.id, isActive: true },
      { tenantId: owner.tenantId, userId: manager.id, plantId: plantB.id, isActive: true }
    ],
    skipDuplicates: true
  });
  const selectAAgain = await owner.request
    .put("/api/v1/auth/session/active-plant")
    .set("Authorization", `Bearer ${managerToken}`)
    .send({ activePlantId: plantA.id });
  assert.equal(selectAAgain.status, 200, JSON.stringify(selectAAgain.body));

  const inactivateA = await owner.request
    .patch(`/api/v1/plants/${plantA.id}`)
    .set("Authorization", `Bearer ${owner.token}`)
    .send({ status: "INACTIVE" });
  assert.equal(inactivateA.status, 200, JSON.stringify(inactivateA.body));

  const invalidatedByPlant = await prisma.session.findUniqueOrThrow({
    where: { id: managerSession.id },
    select: { activePlantId: true, plantReselectionRequired: true }
  });
  assert.equal(invalidatedByPlant.activePlantId, null);
  assert.equal(invalidatedByPlant.plantReselectionRequired, true);

  const contextAfterInactivation = await owner.request
    .get("/api/v1/auth/session/active-plant")
    .set("Authorization", `Bearer ${managerToken}`);
  assert.equal(contextAfterInactivation.status, 200, JSON.stringify(contextAfterInactivation.body));
  assert.equal(contextAfterInactivation.body.data.activePlantId, null);
  assert.equal(contextAfterInactivation.body.data.plantReselectionRequired, true);

  const selectB = await owner.request
    .put("/api/v1/auth/session/active-plant")
    .set("Authorization", `Bearer ${managerToken}`)
    .send({ activePlantId: plantB.id });
  assert.equal(selectB.status, 200, JSON.stringify(selectB.body));
  assert.equal(selectB.body.data.activePlantId, plantB.id);
});
