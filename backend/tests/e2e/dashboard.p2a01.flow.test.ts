import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { prisma } from "../../src/core/prisma/client";
import { signAccessToken } from "../../src/modules/auth/utils/jwt";
import { registerTenant, randomMobile } from "../helpers/vendor-test.utils";

async function createRoleToken(input: { tenantId: string; ownerUserId: string; roleName: "Supervisor" | "Accountant" }) {
  const role = await prisma.role.findFirstOrThrow({ where: { tenantId: input.tenantId, name: input.roleName } });
  const owner = await prisma.user.findUniqueOrThrow({ where: { id: input.ownerUserId } });
  const user = await prisma.user.create({
    data: {
      tenantId: input.tenantId,
      fullName: `${input.roleName} Dashboard Test`,
      mobile: randomMobile(),
      passwordHash: owner.passwordHash,
      roleId: role.id,
      status: "ACTIVE"
    }
  });
  const session = await prisma.session.create({
    data: {
      tenantId: input.tenantId,
      userId: user.id,
      refreshTokenId: randomUUID(),
      status: "ACTIVE",
      expiresAt: new Date(Date.now() + 60 * 60 * 1000)
    }
  });
  const token = signAccessToken({ sub: user.id, tenantId: input.tenantId, roleId: role.id, roleName: input.roleName, sessionId: session.id });
  return { user, token };
}

test("e2e P2A-01: non-owner with no plant access cannot fall through to tenant-wide dashboard", async () => {
  const ctx = await registerTenant();
  const roleUser = await createRoleToken({ tenantId: ctx.tenantId, ownerUserId: ctx.userId, roleName: "Supervisor" });

  for (const path of ["/api/v1/dashboard/overview?period=TODAY", "/api/v1/dashboard/summary", "/api/v1/dashboard/alerts"]) {
    const response = await ctx.request.get(path).set("Authorization", `Bearer ${roleUser.token}`);
    assert.equal(response.status, 403, `${path} must reject zero-membership non-owner`);
    assert.equal(response.body.error.code, "PLANT_ACCESS_REQUIRED");
  }
});

test("e2e P2A-01: Supervisor sees operational data but no financial section and cannot cross plant scope", async () => {
  const ctx = await registerTenant();
  const suffix = Date.now();
  const [allowed, denied] = await Promise.all([
    prisma.plant.create({ data: { tenantId: ctx.tenantId, name: `Supervisor Allowed ${suffix}`, address: "A", state: "MP", district: "Singrauli", status: "ACTIVE" } }),
    prisma.plant.create({ data: { tenantId: ctx.tenantId, name: `Supervisor Denied ${suffix}`, address: "B", state: "MP", district: "Singrauli", status: "ACTIVE" } })
  ]);
  const roleUser = await createRoleToken({ tenantId: ctx.tenantId, ownerUserId: ctx.userId, roleName: "Supervisor" });
  await prisma.userPlant.create({ data: { tenantId: ctx.tenantId, userId: roleUser.user.id, plantId: allowed.id, isActive: true } });
  const brick = await prisma.brickSize.create({ data: { tenantId: ctx.tenantId, name: `Supervisor Brick ${suffix}`, sizeLabel: "4x8", status: "ACTIVE" } });
  await prisma.production.create({ data: { tenantId: ctx.tenantId, plantId: allowed.id, brickSizeId: brick.id, productionDate: new Date(), quantityProduced: 125, createdBy: ctx.userId, idempotencyKey: `supervisor-prod-${suffix}` } });

  const allowedResponse = await ctx.request.get(`/api/v1/dashboard/overview?period=TODAY&plantId=${allowed.id}`).set("Authorization", `Bearer ${roleUser.token}`);
  assert.equal(allowedResponse.status, 200);
  assert.equal(allowedResponse.body.data.operational.production.quantity, 125);
  assert.equal(allowedResponse.body.data.financial, null);
  assert.equal(allowedResponse.body.data.visibility.financial, false);

  const deniedResponse = await ctx.request.get(`/api/v1/dashboard/overview?period=TODAY&plantId=${denied.id}`).set("Authorization", `Bearer ${roleUser.token}`);
  assert.equal(deniedResponse.status, 403);
  assert.equal(deniedResponse.body.error.code, "PLANT_ACCESS_FORBIDDEN");
});

test("e2e P2A-01: Accountant receives financial view only", async () => {
  const ctx = await registerTenant();
  const plant = await prisma.plant.create({ data: { tenantId: ctx.tenantId, name: `Accountant Plant ${Date.now()}`, address: "A", state: "MP", district: "Singrauli", status: "ACTIVE" } });
  const roleUser = await createRoleToken({ tenantId: ctx.tenantId, ownerUserId: ctx.userId, roleName: "Accountant" });
  await prisma.userPlant.create({ data: { tenantId: ctx.tenantId, userId: roleUser.user.id, plantId: plant.id, isActive: true } });

  const response = await ctx.request.get(`/api/v1/dashboard/overview?period=TODAY&plantId=${plant.id}`).set("Authorization", `Bearer ${roleUser.token}`);
  assert.equal(response.status, 200);
  assert.equal(response.body.data.operational, null);
  assert.ok(response.body.data.financial);
  assert.equal(response.body.data.visibility.operational, false);
});

test("e2e P2A-01: custom range validation rejects malformed requests before querying data", async () => {
  const ctx = await registerTenant();
  const missing = await ctx.request.get("/api/v1/dashboard/overview?period=CUSTOM&dateFrom=2026-08-01").set("Authorization", `Bearer ${ctx.token}`);
  assert.equal(missing.status, 422);
  assert.equal(missing.body.error.code, "VALIDATION_ERROR");

  const reversed = await ctx.request.get("/api/v1/dashboard/overview?period=CUSTOM&dateFrom=2026-08-10&dateTo=2026-08-01").set("Authorization", `Bearer ${ctx.token}`);
  assert.equal(reversed.status, 400);
  assert.equal(reversed.body.error.code, "DASHBOARD_RANGE_INVALID");
});
