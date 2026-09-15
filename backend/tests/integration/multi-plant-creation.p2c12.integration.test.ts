import test from "node:test";
import assert from "node:assert/strict";
import { prisma } from "../../src/core/prisma/client";
import { signAccessToken } from "../../src/modules/auth/utils/jwt";
import { registerTenant, randomMobile } from "../helpers/vendor-test.utils";

async function attachPlantLimitPlan(tenantId: string, maxPlants: number) {
  const subscription = await prisma.tenantSubscription.findUniqueOrThrow({ where: { tenantId } });
  const suffix = `${Date.now()}${Math.floor(Math.random() * 1_000_000)}`;
  const plan = await prisma.saasPlan.create({
    data: {
      code: `P2C12_PLANTS_${suffix}`,
      name: `P2C-12 Plant Limit ${suffix}`,
      billingCycle: "MONTHLY",
      price: 1,
      currency: "INR",
      trialDays: 0,
      maxPlants,
      maxUsers: 100,
      features: {},
      status: "ACTIVE",
      isPublic: false,
      sortOrder: 99999
    }
  });
  await prisma.tenantSubscription.update({ where: { tenantId }, data: { planId: plan.id } });
  return async () => {
    await prisma.tenantSubscription.update({ where: { tenantId }, data: { planId: subscription.planId } });
    await prisma.saasPlan.delete({ where: { id: plan.id } });
  };
}

test("integration: P2C-12.2 creates five plants safely and exposes them immediately", async () => {
  const owner = await registerTenant();
  const { request, token, tenantId, userId } = owner;

  const createdPlantIds: string[] = [];

  for (const suffix of ["A", "B", "C", "D", "E"]) {
    const response = await request
      .post("/api/v1/plants")
      .set("Authorization", `Bearer ${token}`)
      .send({
        name: `P2C12 Plant ${suffix} ${Date.now()}`,
        address: `${suffix} Industrial Area, Main Road`,
        state: "Madhya Pradesh",
        district: "Rewa",
        mobile: randomMobile()
      });

    assert.equal(response.status, 201, JSON.stringify(response.body));
    assert.ok(response.body.data.id);
    createdPlantIds.push(response.body.data.id);

    const membership = await prisma.userPlant.findUnique({
      where: {
        userId_plantId: {
          userId,
          plantId: response.body.data.id
        }
      }
    });
    assert.ok(membership);
    assert.equal(membership.tenantId, tenantId);
    assert.equal(membership.isActive, true);

    const audit = await prisma.auditLog.findFirst({
      where: {
        tenantId,
        plantId: response.body.data.id,
        entityId: response.body.data.id,
        entityType: "plant",
        action: "PLANT_CREATED"
      },
      orderBy: { createdAt: "desc" }
    });
    assert.ok(audit);
  }

  const ownerPlants = await request
    .get("/api/v1/plants")
    .set("Authorization", `Bearer ${token}`);
  assert.equal(ownerPlants.status, 200);
  for (const plantId of createdPlantIds) {
    assert.ok(ownerPlants.body.data.some((plant: any) => plant.id === plantId));
  }

  const invalid = await request
    .post("/api/v1/plants")
    .set("Authorization", `Bearer ${token}`)
    .send({
      name: "X",
      address: "bad",
      state: "M",
      district: "R"
    });
  assert.equal(invalid.status, 422);

  const whitespaceOnly = await request
    .post("/api/v1/plants")
    .set("Authorization", `Bearer ${token}`)
    .send({
      name: "     ",
      address: "Valid Industrial Area",
      state: "Madhya Pradesh",
      district: "Rewa"
    });
  assert.equal(whitespaceOnly.status, 422);

  const overlong = await request
    .post("/api/v1/plants")
    .set("Authorization", `Bearer ${token}`)
    .send({
      name: "P".repeat(121),
      address: "Valid Industrial Area",
      state: "Madhya Pradesh",
      district: "Rewa"
    });
  assert.equal(overlong.status, 422);

  // Payload tenantId is never authoritative. Zod strips it and the controller
  // always uses the authenticated tenant from the access token.
  const spoofedTenantId = "00000000-0000-4000-8000-000000000000";
  const tenantSpoof = await request
    .post("/api/v1/plants")
    .set("Authorization", `Bearer ${token}`)
    .send({
      tenantId: spoofedTenantId,
      name: `P2C12 Tenant Safe Plant ${Date.now()}`,
      address: "Tenant Safe Industrial Area",
      state: "Madhya Pradesh",
      district: "Rewa"
    });
  assert.equal(tenantSpoof.status, 201, JSON.stringify(tenantSpoof.body));
  const tenantSafePlant = await prisma.plant.findUniqueOrThrow({ where: { id: tenantSpoof.body.data.id } });
  assert.equal(tenantSafePlant.tenantId, tenantId);
  assert.notEqual(tenantSafePlant.tenantId, spoofedTenantId);

  const managerRole = await prisma.role.findFirstOrThrow({ where: { tenantId, name: "Manager" } });
  const manager = await prisma.user.create({
    data: {
      tenantId,
      fullName: "P2C12 Creation Compatibility Manager",
      mobile: randomMobile(),
      passwordHash: "not-used-in-test",
      roleId: managerRole.id,
      status: "ACTIVE"
    }
  });
  const managerSession = await prisma.session.create({
    data: {
      tenantId,
      userId: manager.id,
      refreshTokenId: `p2c12-create-manager-${Date.now()}`,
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

  // Preserve the established backend contract. P2C-12.2 exposes the new
  // customer-facing Add Plant action only to Owner; it does not silently
  // narrow the pre-existing Owner/Manager API authorization.
  const managerCreate = await request
    .post("/api/v1/plants")
    .set("Authorization", `Bearer ${managerToken}`)
    .send({
      name: `P2C12 Manager Plant ${Date.now()}`,
      address: "Manager Created Plant Industrial Area",
      state: "Madhya Pradesh",
      district: "Satna"
    });
  assert.equal(managerCreate.status, 201, JSON.stringify(managerCreate.body));

  const managerMembership = await prisma.userPlant.findUnique({
    where: {
      userId_plantId: {
        userId: manager.id,
        plantId: managerCreate.body.data.id
      }
    }
  });
  assert.ok(managerMembership);
  assert.equal(managerMembership.isActive, true);
});

test("integration: P2C-12.2 rejects creation beyond the plan plant limit without partial data", async () => {
  const owner = await registerTenant();
  const { request, token, tenantId } = owner;
  const restorePlan = await attachPlantLimitPlan(tenantId, 1);

  try {
    const first = await request
      .post("/api/v1/plants")
      .set("Authorization", `Bearer ${token}`)
      .send({
        name: `P2C12 Limit Plant ${Date.now()}`,
        address: "Limit Plant Industrial Area",
        state: "Madhya Pradesh",
        district: "Rewa"
      });
    assert.equal(first.status, 201, JSON.stringify(first.body));

    const second = await request
      .post("/api/v1/plants")
      .set("Authorization", `Bearer ${token}`)
      .send({
        name: `P2C12 Over Limit Plant ${Date.now()}`,
        address: "Over Limit Industrial Area",
        state: "Madhya Pradesh",
        district: "Satna"
      });

    assert.equal(second.status, 403, JSON.stringify(second.body));
    assert.equal(second.body.error?.code ?? second.body.errorCode, "PLAN_PLANT_LIMIT_REACHED");
    assert.equal(await prisma.plant.count({ where: { tenantId, status: "ACTIVE", deletedAt: null } }), 1);
    assert.equal(await prisma.userPlant.count({ where: { tenantId } }), 1);
  } finally {
    await restorePlan();
  }
});
