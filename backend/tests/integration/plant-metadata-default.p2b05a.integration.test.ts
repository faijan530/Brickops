import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import test from "node:test";
import { prisma } from "../../src/core/prisma/client";
import { signAccessToken } from "../../src/modules/auth/utils/jwt";
import { randomMobile, registerTenant } from "../helpers/vendor-test.utils";

async function createPlant(
  owner: Awaited<ReturnType<typeof registerTenant>>,
  suffix: string,
  extra: Record<string, unknown> = {}
) {
  const response = await owner.request
    .post("/api/v1/plants")
    .set("Authorization", `Bearer ${owner.token}`)
    .send({
      name: `A04 Plant ${suffix}`,
      address: `A04 Industrial Area ${suffix}`,
      state: "Maharashtra",
      district: "Pune",
      ...extra
    });
  assert.equal(response.status, 201, JSON.stringify(response.body));
  return response.body.data as {
    id: string;
    isDefault: boolean;
    status: string;
    latitude: number | null;
    longitude: number | null;
    timezone: string | null;
  };
}

test("integration: A04 plant metadata and deterministic default semantics", async () => {
  const owner = await registerTenant();
  const otherTenant = await registerTenant();

  const first = await createPlant(owner, randomUUID().slice(0, 8), {
    latitude: 18.5204,
    longitude: 73.8567,
    timezone: "Asia/Kolkata"
  });
  assert.equal(first.isDefault, true, "first active plant should become default");
  assert.equal(first.latitude, 18.5204);
  assert.equal(first.longitude, 73.8567);
  assert.equal(first.timezone, "Asia/Kolkata");

  const second = await createPlant(owner, randomUUID().slice(0, 8));
  assert.equal(second.isDefault, false, "additional plants must not steal default automatically");
  assert.equal(second.timezone, null, "null plant timezone inherits tenant default by policy");

  for (const body of [
    {
      name: `Invalid Lat ${randomUUID().slice(0, 6)}`,
      address: "Invalid coordinate plant",
      state: "Maharashtra",
      district: "Pune",
      latitude: 91
    },
    {
      name: `Invalid Long ${randomUUID().slice(0, 6)}`,
      address: "Invalid coordinate plant",
      state: "Maharashtra",
      district: "Pune",
      longitude: -181
    },
    {
      name: `Invalid TZ ${randomUUID().slice(0, 6)}`,
      address: "Invalid timezone plant",
      state: "Maharashtra",
      district: "Pune",
      timezone: "Not/A-Timezone"
    }
  ]) {
    const invalid = await owner.request
      .post("/api/v1/plants")
      .set("Authorization", `Bearer ${owner.token}`)
      .send(body);
    assert.equal(invalid.status, 422, JSON.stringify(body));
  }

  const setSecond = await owner.request
    .post(`/api/v1/plants/${second.id}/set-default`)
    .set("Authorization", `Bearer ${owner.token}`)
    .send({});
  assert.equal(setSecond.status, 200, JSON.stringify(setSecond.body));
  assert.equal(setSecond.body.data.id, second.id);
  assert.equal(setSecond.body.data.isDefault, true);

  let defaults = await prisma.plant.findMany({
    where: { tenantId: owner.tenantId, isDefault: true, deletedAt: null },
    select: { id: true, status: true }
  });
  assert.deepEqual(defaults, [{ id: second.id, status: "ACTIVE" }]);

  // Concurrent changes serialize on the tenant default-plant advisory lock.
  const [setFirstRace, setSecondRace] = await Promise.all([
    owner.request
      .post(`/api/v1/plants/${first.id}/set-default`)
      .set("Authorization", `Bearer ${owner.token}`)
      .send({}),
    owner.request
      .post(`/api/v1/plants/${second.id}/set-default`)
      .set("Authorization", `Bearer ${owner.token}`)
      .send({})
  ]);
  assert.equal(setFirstRace.status, 200, JSON.stringify(setFirstRace.body));
  assert.equal(setSecondRace.status, 200, JSON.stringify(setSecondRace.body));

  defaults = await prisma.plant.findMany({
    where: { tenantId: owner.tenantId, isDefault: true, deletedAt: null },
    select: { id: true, status: true }
  });
  assert.equal(defaults.length, 1, "concurrent set-default must still leave exactly one default");
  assert.ok([first.id, second.id].includes(defaults[0].id));
  assert.equal(defaults[0].status, "ACTIVE");

  // Cross-tenant guessed plant ids cannot be selected.
  const foreignPlant = await createPlant(otherTenant, randomUUID().slice(0, 8));
  const crossTenant = await owner.request
    .post(`/api/v1/plants/${foreignPlant.id}/set-default`)
    .set("Authorization", `Bearer ${owner.token}`)
    .send({});
  assert.equal(crossTenant.status, 400);
  assert.equal(crossTenant.body.error.code, "PLANT_DEFAULT_INVALID");

  // Managers cannot change tenant default semantics.
  const managerRole = await prisma.role.findFirstOrThrow({
    where: { tenantId: owner.tenantId, name: "Manager" }
  });
  const manager = await prisma.user.create({
    data: {
      tenantId: owner.tenantId,
      fullName: "A04 Manager",
      mobile: randomMobile(),
      passwordHash: "not-used-by-token-test",
      roleId: managerRole.id,
      status: "ACTIVE"
    }
  });
  await prisma.userPlant.create({
    data: {
      tenantId: owner.tenantId,
      userId: manager.id,
      plantId: first.id,
      isActive: true
    }
  });
  const managerSession = await prisma.session.create({
    data: {
      tenantId: owner.tenantId,
      userId: manager.id,
      refreshTokenId: `a04-manager-${randomUUID()}`,
      status: "ACTIVE",
      expiresAt: new Date(Date.now() + 60 * 60 * 1000)
    }
  });
  const managerToken = signAccessToken({
    sub: manager.id,
    tenantId: owner.tenantId,
    roleId: managerRole.id,
    roleName: "Manager",
    sessionId: managerSession.id
  });
  const managerDefault = await owner.request
    .post(`/api/v1/plants/${first.id}/set-default`)
    .set("Authorization", `Bearer ${managerToken}`)
    .send({});
  assert.equal(managerDefault.status, 403);

  // Force a known default, then inactivate it. The oldest remaining active plant
  // becomes the deterministic fallback.
  const makeFirstDefault = await owner.request
    .post(`/api/v1/plants/${first.id}/set-default`)
    .set("Authorization", `Bearer ${owner.token}`)
    .send({});
  assert.equal(makeFirstDefault.status, 200);

  const inactivateFirst = await owner.request
    .patch(`/api/v1/plants/${first.id}`)
    .set("Authorization", `Bearer ${owner.token}`)
    .send({ status: "INACTIVE" });
  assert.equal(inactivateFirst.status, 200, JSON.stringify(inactivateFirst.body));
  assert.equal(inactivateFirst.body.data.isDefault, false);

  const secondAfterFallback = await prisma.plant.findUniqueOrThrow({
    where: { id: second.id },
    select: { isDefault: true, status: true }
  });
  assert.equal(secondAfterFallback.status, "ACTIVE");
  assert.equal(secondAfterFallback.isDefault, true);

  const inactiveDefaultAttempt = await owner.request
    .post(`/api/v1/plants/${first.id}/set-default`)
    .set("Authorization", `Bearer ${owner.token}`)
    .send({});
  assert.equal(inactiveDefaultAttempt.status, 400);
  assert.equal(inactiveDefaultAttempt.body.error.code, "PLANT_DEFAULT_INVALID");

  // Metadata can be cleared and remains additive/backward compatible.
  const clearMetadata = await owner.request
    .patch(`/api/v1/plants/${second.id}`)
    .set("Authorization", `Bearer ${owner.token}`)
    .send({ latitude: null, longitude: null, timezone: null });
  assert.equal(clearMetadata.status, 200);
  assert.equal(clearMetadata.body.data.latitude, null);
  assert.equal(clearMetadata.body.data.longitude, null);
  assert.equal(clearMetadata.body.data.timezone, null);

  // If no active default exists, reactivating a plant deterministically restores
  // one default rather than leaving the tenant ambiguous.
  const inactivateSecond = await owner.request
    .patch(`/api/v1/plants/${second.id}`)
    .set("Authorization", `Bearer ${owner.token}`)
    .send({ status: "INACTIVE" });
  assert.equal(inactivateSecond.status, 200);
  assert.equal(
    await prisma.plant.count({
      where: { tenantId: owner.tenantId, isDefault: true, deletedAt: null }
    }),
    0
  );

  const reactivateFirst = await owner.request
    .patch(`/api/v1/plants/${first.id}`)
    .set("Authorization", `Bearer ${owner.token}`)
    .send({ status: "ACTIVE" });
  assert.equal(reactivateFirst.status, 200, JSON.stringify(reactivateFirst.body));
  assert.equal(reactivateFirst.body.data.isDefault, true);

  defaults = await prisma.plant.findMany({
    where: { tenantId: owner.tenantId, isDefault: true, deletedAt: null },
    select: { id: true, status: true }
  });
  assert.deepEqual(defaults, [{ id: first.id, status: "ACTIVE" }]);
});
