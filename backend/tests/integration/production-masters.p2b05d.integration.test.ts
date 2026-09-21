import assert from "node:assert/strict";
import test from "node:test";
import { prisma } from "../../src/core/prisma/client";
import { signAccessToken } from "../../src/modules/auth/utils/jwt";
import { randomMobile, registerTenant } from "../helpers/vendor-test.utils";

async function createPlant(owner: Awaited<ReturnType<typeof registerTenant>>, suffix: string) {
  const response = await owner.request
    .post("/api/v1/plants")
    .set("Authorization", `Bearer ${owner.token}`)
    .send({
      name: `D00 Plant ${suffix} ${Date.now()}`,
      address: `${suffix} Industrial Area`,
      state: "Maharashtra",
      district: "Pune"
    });
  assert.equal(response.status, 201, JSON.stringify(response.body));
  return response.body.data as { id: string };
}

test("integration: D00 production machine and shift masters are plant-scoped and history-safe", async () => {
  const owner = await registerTenant();
  const otherTenant = await registerTenant();
  const plantA = await createPlant(owner, "A");
  const plantB = await createPlant(owner, "B");
  const foreignPlant = await createPlant(otherTenant, "Foreign");

  const machineA = await owner.request
    .post("/api/v1/production-masters/machines")
    .set("Authorization", `Bearer ${owner.token}`)
    .send({ plantId: plantA.id, name: "Hydraulic Press 1", code: "hp-01" });
  assert.equal(machineA.status, 201, JSON.stringify(machineA.body));
  assert.equal(machineA.body.data.plantId, plantA.id);
  assert.equal(machineA.body.data.code, "HP-01");
  const machineAId = machineA.body.data.id as string;

  const duplicateMachine = await owner.request
    .post("/api/v1/production-masters/machines")
    .set("Authorization", `Bearer ${owner.token}`)
    .send({ plantId: plantA.id, name: "Hydraulic Press 1", code: "HP-99" });
  assert.equal(duplicateMachine.status, 409, JSON.stringify(duplicateMachine.body));
  assert.equal(duplicateMachine.body.error.code, "PRODUCTION_MACHINE_DUPLICATE");

  // The same display name is valid at another plant.
  const machineB = await owner.request
    .post("/api/v1/production-masters/machines")
    .set("Authorization", `Bearer ${owner.token}`)
    .send({ plantId: plantB.id, name: "Hydraulic Press 1", code: "HP-01" });
  assert.equal(machineB.status, 201, JSON.stringify(machineB.body));
  const machineBId = machineB.body.data.id as string;

  const foreignMachine = await otherTenant.request
    .post("/api/v1/production-masters/machines")
    .set("Authorization", `Bearer ${otherTenant.token}`)
    .send({ plantId: foreignPlant.id, name: "Foreign Machine", code: "FOREIGN-01" });
  assert.equal(foreignMachine.status, 201, JSON.stringify(foreignMachine.body));
  const foreignMachineId = foreignMachine.body.data.id as string;

  const duplicateCode = await owner.request
    .post("/api/v1/production-masters/machines")
    .set("Authorization", `Bearer ${owner.token}`)
    .send({ plantId: plantA.id, name: "Second Press", code: "hp-01" });
  assert.equal(duplicateCode.status, 409, JSON.stringify(duplicateCode.body));

  const shiftA = await owner.request
    .post("/api/v1/production-masters/shifts")
    .set("Authorization", `Bearer ${owner.token}`)
    .send({ plantId: plantA.id, name: "Day Shift", startTime: "06:00", endTime: "14:00" });
  assert.equal(shiftA.status, 201, JSON.stringify(shiftA.body));
  const shiftAId = shiftA.body.data.id as string;

  const overnightShift = await owner.request
    .post("/api/v1/production-masters/shifts")
    .set("Authorization", `Bearer ${owner.token}`)
    .send({ plantId: plantA.id, name: "Night Shift", startTime: "22:00", endTime: "06:00" });
  assert.equal(overnightShift.status, 201, JSON.stringify(overnightShift.body));

  const invalidTime = await owner.request
    .post("/api/v1/production-masters/shifts")
    .set("Authorization", `Bearer ${owner.token}`)
    .send({ plantId: plantA.id, name: "Invalid Shift", startTime: "25:00" });
  assert.equal(invalidTime.status, 422, JSON.stringify(invalidTime.body));

  const duplicateShift = await owner.request
    .post("/api/v1/production-masters/shifts")
    .set("Authorization", `Bearer ${owner.token}`)
    .send({ plantId: plantA.id, name: "Day Shift" });
  assert.equal(duplicateShift.status, 409, JSON.stringify(duplicateShift.body));

  const ownerMachinesA = await owner.request
    .get(`/api/v1/production-masters/machines?plantId=${plantA.id}`)
    .set("Authorization", `Bearer ${owner.token}`);
  assert.equal(ownerMachinesA.status, 200, JSON.stringify(ownerMachinesA.body));
  assert.ok(ownerMachinesA.body.data.some((row: any) => row.id === machineAId));
  assert.ok(ownerMachinesA.body.data.every((row: any) => row.plantId === plantA.id));

  const crossTenantPlant = await owner.request
    .get(`/api/v1/production-masters/machines?plantId=${foreignPlant.id}`)
    .set("Authorization", `Bearer ${owner.token}`);
  assert.equal(crossTenantPlant.status, 404, JSON.stringify(crossTenantPlant.body));
  assert.equal(crossTenantPlant.body.error.code, "PLANT_NOT_FOUND");

  const managerRole = await prisma.role.findFirstOrThrow({
    where: { tenantId: owner.tenantId, name: "Manager" }
  });
  const manager = await prisma.user.create({
    data: {
      tenantId: owner.tenantId,
      fullName: "D00 Manager",
      mobile: randomMobile(),
      passwordHash: "not-used-in-token-test",
      roleId: managerRole.id,
      status: "ACTIVE"
    }
  });
  await prisma.userPlant.create({
    data: {
      tenantId: owner.tenantId,
      userId: manager.id,
      plantId: plantA.id,
      isActive: true
    }
  });
  const managerSession = await prisma.session.create({
    data: {
      tenantId: owner.tenantId,
      userId: manager.id,
      refreshTokenId: `d00-manager-${Date.now()}`,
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

  const managerList = await owner.request
    .get("/api/v1/production-masters/machines")
    .set("Authorization", `Bearer ${managerToken}`);
  assert.equal(managerList.status, 200, JSON.stringify(managerList.body));
  assert.ok(managerList.body.data.some((row: any) => row.id === machineAId));
  assert.ok(managerList.body.data.every((row: any) => row.plantId === plantA.id));

  const managerPlantBList = await owner.request
    .get(`/api/v1/production-masters/machines?plantId=${plantB.id}`)
    .set("Authorization", `Bearer ${managerToken}`);
  assert.equal(managerPlantBList.status, 403, JSON.stringify(managerPlantBList.body));
  assert.equal(managerPlantBList.body.error.code, "PLANT_ACCESS_FORBIDDEN");

  const managerPlantBCreate = await owner.request
    .post("/api/v1/production-masters/machines")
    .set("Authorization", `Bearer ${managerToken}`)
    .send({ plantId: plantB.id, name: "Forbidden Machine" });
  assert.equal(managerPlantBCreate.status, 403, JSON.stringify(managerPlantBCreate.body));

  const managerPlantBUpdate = await owner.request
    .patch(`/api/v1/production-masters/machines/${machineBId}`)
    .set("Authorization", `Bearer ${managerToken}`)
    .send({ name: "Forbidden Rename" });
  assert.equal(managerPlantBUpdate.status, 403, JSON.stringify(managerPlantBUpdate.body));
  assert.equal(managerPlantBUpdate.body.error.code, "PLANT_ACCESS_FORBIDDEN");

  const crossTenantMachineUpdate = await owner.request
    .patch(`/api/v1/production-masters/machines/${foreignMachineId}`)
    .set("Authorization", `Bearer ${owner.token}`)
    .send({ name: "Cross Tenant Rename" });
  assert.equal(crossTenantMachineUpdate.status, 404, JSON.stringify(crossTenantMachineUpdate.body));
  assert.equal(crossTenantMachineUpdate.body.error.code, "PRODUCTION_MACHINE_NOT_FOUND");

  const managerPlantACreate = await owner.request
    .post("/api/v1/production-masters/machines")
    .set("Authorization", `Bearer ${managerToken}`)
    .send({ plantId: plantA.id, name: "Manager Machine" });
  assert.equal(managerPlantACreate.status, 201, JSON.stringify(managerPlantACreate.body));

  const inactivateMachine = await owner.request
    .patch(`/api/v1/production-masters/machines/${machineAId}`)
    .set("Authorization", `Bearer ${owner.token}`)
    .send({ status: "INACTIVE" });
  assert.equal(inactivateMachine.status, 200, JSON.stringify(inactivateMachine.body));
  assert.equal(inactivateMachine.body.data.status, "INACTIVE");

  const inactiveMachines = await owner.request
    .get(`/api/v1/production-masters/machines?plantId=${plantA.id}&status=INACTIVE`)
    .set("Authorization", `Bearer ${owner.token}`);
  assert.equal(inactiveMachines.status, 200, JSON.stringify(inactiveMachines.body));
  assert.ok(inactiveMachines.body.data.some((row: any) => row.id === machineAId));

  const inactivateShift = await owner.request
    .patch(`/api/v1/production-masters/shifts/${shiftAId}`)
    .set("Authorization", `Bearer ${owner.token}`)
    .send({ status: "INACTIVE" });
  assert.equal(inactivateShift.status, 200, JSON.stringify(inactivateShift.body));
  assert.equal(inactivateShift.body.data.status, "INACTIVE");

  // Inactive masters remain readable for future historical references.
  const inactiveShifts = await owner.request
    .get(`/api/v1/production-masters/shifts?plantId=${plantA.id}&status=INACTIVE`)
    .set("Authorization", `Bearer ${owner.token}`);
  assert.equal(inactiveShifts.status, 200, JSON.stringify(inactiveShifts.body));
  assert.ok(inactiveShifts.body.data.some((row: any) => row.id === shiftAId));

  const machineAudit = await prisma.auditLog.findFirst({
    where: {
      tenantId: owner.tenantId,
      plantId: plantA.id,
      entityType: "production_machine",
      entityId: machineAId,
      action: "PRODUCTION_MACHINE_INACTIVATED"
    }
  });
  assert.ok(machineAudit);

  const shiftAudit = await prisma.auditLog.findFirst({
    where: {
      tenantId: owner.tenantId,
      plantId: plantA.id,
      entityType: "production_shift",
      entityId: shiftAId,
      action: "PRODUCTION_SHIFT_INACTIVATED"
    }
  });
  assert.ok(shiftAudit);

  // Inactive plant cannot accept newly activated/created production masters.
  const inactivePlant = await owner.request
    .patch(`/api/v1/plants/${plantB.id}`)
    .set("Authorization", `Bearer ${owner.token}`)
    .send({ status: "INACTIVE" });
  assert.equal(inactivePlant.status, 200, JSON.stringify(inactivePlant.body));

  const createOnInactivePlant = await owner.request
    .post("/api/v1/production-masters/shifts")
    .set("Authorization", `Bearer ${owner.token}`)
    .send({ plantId: plantB.id, name: "Inactive Plant Shift" });
  assert.equal(createOnInactivePlant.status, 400, JSON.stringify(createOnInactivePlant.body));
  assert.equal(createOnInactivePlant.body.error.code, "PRODUCTION_MASTER_PLANT_INACTIVE");
});
