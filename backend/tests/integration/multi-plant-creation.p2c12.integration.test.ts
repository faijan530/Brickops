import test from "node:test";
import assert from "node:assert/strict";
import { prisma } from "../../src/core/prisma/client";
import { signAccessToken } from "../../src/modules/auth/utils/jwt";
import { registerTenant, randomMobile } from "../helpers/vendor-test.utils";

test("integration: P2C-12.2 creates additional plants safely and exposes them immediately", async () => {
  const owner = await registerTenant();
  const { request, token, tenantId, userId } = owner;

  const createdPlantIds: string[] = [];

  for (const suffix of ["B", "C", "D", "E"]) {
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
  assert.equal(invalid.status, 400);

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

  // Preserve the existing backend contract: Manager creation remains supported.
  // P2C-12.2 adds the new creation UI only for Owner; it does not silently narrow this API.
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
