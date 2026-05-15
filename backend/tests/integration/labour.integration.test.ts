import test from "node:test";
import assert from "node:assert/strict";
import { prisma } from "../../src/core/prisma/client";
import { registerTenant } from "../helpers/vendor-test.utils";
import { hashPassword } from "../../src/modules/auth/utils/password";

async function createUserTokenByRole(input: { request: any; tenantId: string; roleName: "Supervisor" | "Accountant" }) {
  const role = await prisma.role.findFirstOrThrow({ where: { tenantId: input.tenantId, name: input.roleName } });
  const mobile = "9" + Math.floor(100000000 + Math.random() * 900000000).toString();
  const password = "Password@123";
  const user = await prisma.user.create({
    data: {
      tenantId: input.tenantId,
      fullName: `${input.roleName} User`,
      mobile,
      passwordHash: await hashPassword(password),
      roleId: role.id
    }
  });
  const login = await input.request.post("/api/v1/auth/login").send({ identifier: mobile, password });
  assert.equal(login.status, 200);
  return { token: login.body.data.accessToken as string, userId: user.id };
}

test("integration: labour create supports production link, worker count, contractor, and idempotent replay", async () => {
  const { request, token, tenantId, userId } = await registerTenant();
  const plant = await prisma.plant.create({ data: { tenantId, name: `Lab Plant ${Date.now()}`, address: "A", state: "MP", district: "Rewa", status: "ACTIVE" } });
  await prisma.userPlant.create({ data: { tenantId, userId, plantId: plant.id, isActive: true } });
  const brick = await prisma.brickSize.create({ data: { tenantId, name: `Lab Brick ${Date.now()}`, sizeLabel: "4x8", status: "ACTIVE" } });

  const production = await prisma.production.create({
    data: {
      tenantId,
      plantId: plant.id,
      brickSizeId: brick.id,
      productionDate: new Date(),
      quantityProduced: 50,
      idempotencyKey: `seed-prod-${Date.now()}`,
      createdBy: userId
    }
  });

  const key = `labour-${Date.now()}`;
  const payload = {
    plantId: plant.id,
    productionId: production.id,
    contractorName: "Sharma Contractors",
    labourGroupName: "Group A",
    workerCount: 7,
    workDate: new Date().toISOString(),
    wageAmount: 3500,
    notes: "Daily batch",
    idempotencyKey: key
  };

  const first = await request.post("/api/v1/labour-entries").set("Authorization", `Bearer ${token}`).send(payload);
  const replay = await request.post("/api/v1/labour-entries").set("Authorization", `Bearer ${token}`).send(payload);
  assert.equal(first.status, 201);
  assert.equal(replay.status, 200);

  const rows = await prisma.labourEntry.findMany({ where: { tenantId, idempotencyKey: key } });
  assert.equal(rows.length, 1);
  assert.equal(rows[0].productionId, production.id);
  assert.equal(rows[0].workerCount, 7);
  assert.equal(rows[0].contractorName, "Sharma Contractors");

  const supervisor = await createUserTokenByRole({ request, tenantId, roleName: "Supervisor" });
  const accountant = await createUserTokenByRole({ request, tenantId, roleName: "Accountant" });
  await prisma.userPlant.create({ data: { tenantId, userId: supervisor.userId, plantId: plant.id, isActive: true } });
  await prisma.userPlant.create({ data: { tenantId, userId: accountant.userId, plantId: plant.id, isActive: true } });

  const supervisorPayload = {
    plantId: plant.id,
    labourGroupName: "Group Supervisor",
    workerCount: 2,
    workDate: new Date().toISOString(),
    wageAmount: 900,
    idempotencyKey: `sup-${Date.now()}`
  };
  const allowed = await request.post("/api/v1/labour-entries").set("Authorization", `Bearer ${supervisor.token}`).send(supervisorPayload);
  const denied = await request.post("/api/v1/labour-entries").set("Authorization", `Bearer ${accountant.token}`).send({ ...supervisorPayload, idempotencyKey: `${supervisorPayload.idempotencyKey}-x` });
  assert.equal(allowed.status, 201);
  assert.equal(denied.status, 403);
});

test("integration: labour orphan prevention rejects invalid/mismatched production link", async () => {
  const { request, token, tenantId, userId } = await registerTenant();
  const plantA = await prisma.plant.create({ data: { tenantId, name: `Lab A ${Date.now()}`, address: "A", state: "MP", district: "Rewa", status: "ACTIVE" } });
  const plantB = await prisma.plant.create({ data: { tenantId, name: `Lab B ${Date.now()}`, address: "A", state: "MP", district: "Rewa", status: "ACTIVE" } });
  await prisma.userPlant.create({ data: { tenantId, userId, plantId: plantA.id, isActive: true } });
  await prisma.userPlant.create({ data: { tenantId, userId, plantId: plantB.id, isActive: true } });
  const brick = await prisma.brickSize.create({ data: { tenantId, name: `Lab Brick ${Date.now()}`, sizeLabel: "4x8", status: "ACTIVE" } });
  const production = await prisma.production.create({
    data: {
      tenantId,
      plantId: plantA.id,
      brickSizeId: brick.id,
      productionDate: new Date(),
      quantityProduced: 20,
      idempotencyKey: `seed-mismatch-${Date.now()}`,
      createdBy: userId
    }
  });

  const mismatch = await request.post("/api/v1/labour-entries").set("Authorization", `Bearer ${token}`).send({
    plantId: plantB.id,
    productionId: production.id,
    labourGroupName: "Group B",
    workerCount: 3,
    workDate: new Date().toISOString(),
    wageAmount: 1200,
    idempotencyKey: `mismatch-${Date.now()}`
  });
  assert.equal(mismatch.status, 400);

  const notFound = await request.post("/api/v1/labour-entries").set("Authorization", `Bearer ${token}`).send({
    plantId: plantA.id,
    productionId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
    labourGroupName: "Group C",
    workerCount: 2,
    workDate: new Date().toISOString(),
    wageAmount: 800,
    idempotencyKey: `not-found-${Date.now()}`
  });
  assert.equal(notFound.status, 404);
});

test("integration: labour list filters are plant-scoped and summary totals are correct", async () => {
  const { request, token, tenantId, userId } = await registerTenant();
  const allowed = await prisma.plant.create({ data: { tenantId, name: `Allowed ${Date.now()}`, address: "A", state: "MP", district: "Rewa", status: "ACTIVE" } });
  const denied = await prisma.plant.create({ data: { tenantId, name: `Denied ${Date.now()}`, address: "A", state: "MP", district: "Rewa", status: "ACTIVE" } });
  await prisma.userPlant.create({ data: { tenantId, userId, plantId: allowed.id, isActive: true } });

  await prisma.labourEntry.createMany({
    data: [
      {
        tenantId,
        plantId: allowed.id,
        labourGroupName: "Group 1",
        contractorName: "Apex",
        workerCount: 5,
        workDate: new Date(),
        wageAmount: 2000,
        idempotencyKey: `s1-${Date.now()}`,
        createdBy: userId
      },
      {
        tenantId,
        plantId: allowed.id,
        labourGroupName: "Group 2",
        contractorName: "Apex",
        workerCount: 3,
        workDate: new Date(),
        wageAmount: 1200,
        idempotencyKey: `s2-${Date.now()}`,
        createdBy: userId
      },
      {
        tenantId,
        plantId: denied.id,
        labourGroupName: "Group X",
        contractorName: "Hidden",
        workerCount: 9,
        workDate: new Date(),
        wageAmount: 9000,
        idempotencyKey: `s3-${Date.now()}`,
        createdBy: userId
      }
    ]
  });

  const filtered = await request.get(`/api/v1/labour-entries?contractorName=Apex&page=1&pageSize=20`).set("Authorization", `Bearer ${token}`);
  assert.equal(filtered.status, 200);
  assert.equal(filtered.body.data.length, 2);
  assert.ok(filtered.body.data.every((row: { plantId: string }) => row.plantId === allowed.id));

  const summary = await prisma.labourEntry.aggregate({
    where: { tenantId, plantId: allowed.id, contractorName: { contains: "Apex", mode: "insensitive" } },
    _count: { _all: true },
    _sum: { workerCount: true, wageAmount: true }
  });
  assert.equal(summary._count._all, 2);
  assert.equal(summary._sum.workerCount, 8);
});
