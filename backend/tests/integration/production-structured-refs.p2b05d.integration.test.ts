import assert from "node:assert/strict";
import test from "node:test";
import { prisma } from "../../src/core/prisma/client";
import { randomMobile, registerTenant } from "../helpers/vendor-test.utils";
import { hashPassword } from "../../src/modules/auth/utils/password";

async function setupContext(owner: Awaited<ReturnType<typeof registerTenant>>, suffix: string) {
  const plant = await prisma.plant.create({
    data: {
      tenantId: owner.tenantId,
      name: `D01 Plant ${suffix} ${Date.now()}-${Math.random()}`,
      address: "Industrial Area",
      state: "Maharashtra",
      district: "Pune",
      status: "ACTIVE"
    }
  });
  const unit = await prisma.unit.create({
    data: {
      tenantId: owner.tenantId,
      name: `D01 Unit ${suffix} ${Date.now()}-${Math.random()}`,
      code: `D01${Math.floor(Math.random() * 999999)}`,
      status: "ACTIVE"
    }
  });
  const material = await prisma.materialType.create({
    data: {
      tenantId: owner.tenantId,
      name: `D01 Material ${suffix} ${Date.now()}-${Math.random()}`,
      unitId: unit.id,
      status: "ACTIVE"
    }
  });
  const brick = await prisma.brickSize.create({
    data: {
      tenantId: owner.tenantId,
      name: `D01 Brick ${suffix} ${Date.now()}-${Math.random()}`,
      sizeLabel: "8 Inch",
      status: "ACTIVE"
    }
  });
  await prisma.materialStock.create({
    data: {
      tenantId: owner.tenantId,
      plantId: plant.id,
      materialId: material.id,
      unitId: unit.id,
      currentQuantity: 1000
    }
  });
  return { plant, unit, material, brick };
}

async function createSupervisor(tenantId: string, plantId?: string) {
  const role = await prisma.role.findFirstOrThrow({ where: { tenantId, name: "Supervisor" } });
  const user = await prisma.user.create({
    data: {
      tenantId,
      fullName: `D01 Supervisor ${Date.now()}-${Math.random()}`,
      mobile: randomMobile(),
      passwordHash: await hashPassword("Password@123"),
      roleId: role.id,
      status: "ACTIVE"
    }
  });
  if (plantId) {
    await prisma.userPlant.create({
      data: { tenantId, userId: user.id, plantId, isActive: true }
    });
  }
  return user;
}

function productionPayload(input: {
  plantId: string;
  brickSizeId: string;
  materialId: string;
  unitId: string;
  idempotencyKey: string;
}) {
  return {
    plantId: input.plantId,
    brickSizeId: input.brickSizeId,
    productionDate: new Date().toISOString(),
    quantityProduced: 100,
    idempotencyKey: input.idempotencyKey,
    materialConsumptions: [
      {
        materialId: input.materialId,
        unitId: input.unitId,
        quantityConsumed: 10
      }
    ]
  };
}

test("integration: D01 structured production references are additive, plant-safe and historically snapshotted", async () => {
  const owner = await registerTenant();
  const otherTenant = await registerTenant();
  const a = await setupContext(owner, "A");
  const b = await setupContext(owner, "B");
  const foreign = await setupContext(otherTenant, "Foreign");

  const machine = await prisma.productionMachine.create({
    data: {
      tenantId: owner.tenantId,
      plantId: a.plant.id,
      name: "Press Alpha",
      code: "PRESS-A"
    }
  });
  const shift = await prisma.productionShift.create({
    data: {
      tenantId: owner.tenantId,
      plantId: a.plant.id,
      name: "Morning Structured",
      startTime: "06:00",
      endTime: "14:00"
    }
  });
  const supervisor = await createSupervisor(owner.tenantId, a.plant.id);
  const supervisorLogin = await owner.request
    .post("/api/v1/auth/login")
    .send({ identifier: supervisor.mobile, password: "Password@123" });
  assert.equal(supervisorLogin.status, 200, JSON.stringify(supervisorLogin.body));
  const supervisorToken = supervisorLogin.body.data.accessToken as string;

  const supervisorOptions = await owner.request
    .get(`/api/v1/production-masters/supervisors?plantId=${a.plant.id}`)
    .set("Authorization", `Bearer ${supervisorToken}`);
  assert.equal(supervisorOptions.status, 200, JSON.stringify(supervisorOptions.body));
  assert.ok(supervisorOptions.body.data.some((row: any) => row.id === supervisor.id));
  assert.ok(supervisorOptions.body.data.every((row: any) => !("mobile" in row) && !("email" in row)));

  const forbiddenSupervisorOptions = await owner.request
    .get(`/api/v1/production-masters/supervisors?plantId=${b.plant.id}`)
    .set("Authorization", `Bearer ${supervisorToken}`);
  assert.equal(forbiddenSupervisorOptions.status, 403, JSON.stringify(forbiddenSupervisorOptions.body));
  assert.equal(forbiddenSupervisorOptions.body.error.code, "PLANT_ACCESS_FORBIDDEN");

  // Existing clients remain valid with only legacy free-text shift.
  const legacy = await owner.request
    .post("/api/v1/productions")
    .set("Authorization", `Bearer ${owner.token}`)
    .send({
      ...productionPayload({
        plantId: a.plant.id,
        brickSizeId: a.brick.id,
        materialId: a.material.id,
        unitId: a.unit.id,
        idempotencyKey: `d01-legacy-${Date.now()}`
      }),
      shift: "MORNING"
    });

  assert.equal(legacy.status, 201, JSON.stringify(legacy.body));
  assert.equal(legacy.body.data.shift, "MORNING");
  assert.equal(legacy.body.data.machineId, null);
  assert.equal(legacy.body.data.shiftId, null);
  assert.equal(legacy.body.data.supervisorUserId, null);

  const key = `d01-refs-${Date.now()}`;
  const created = await owner.request
    .post("/api/v1/productions")
    .set("Authorization", `Bearer ${owner.token}`)
    .send({
      ...productionPayload({
        plantId: a.plant.id,
        brickSizeId: a.brick.id,
        materialId: a.material.id,
        unitId: a.unit.id,
        idempotencyKey: key
      }),
      shift: "Morning",
      machineId: machine.id,
      shiftId: shift.id,
      supervisorUserId: supervisor.id,
      plannedQuantity: 120
    });

  assert.equal(created.status, 201, JSON.stringify(created.body));
  const createdId = created.body.data.id as string;

  const persisted = await prisma.production.findUniqueOrThrow({ where: { id: createdId } });
  assert.equal(persisted.machineId, machine.id);
  assert.equal(persisted.machineName, "Press Alpha");
  assert.equal(persisted.shiftId, shift.id);
  assert.equal(persisted.shiftName, "Morning Structured");
  assert.equal(persisted.supervisorUserId, supervisor.id);
  assert.equal(persisted.supervisorName, supervisor.fullName);
  assert.equal(String(persisted.plannedQuantity), "120");
  assert.equal(persisted.shift, "Morning");

  const detail = await owner.request
    .get(`/api/v1/productions/${createdId}`)
    .set("Authorization", `Bearer ${owner.token}`);
  assert.equal(detail.status, 200, JSON.stringify(detail.body));
  assert.equal(detail.body.data.machine.id, machine.id);
  assert.equal(detail.body.data.structuredShift.id, shift.id);
  assert.equal(detail.body.data.supervisor.id, supervisor.id);

  // Master changes do not rewrite immutable snapshots on historical Production.
  await prisma.productionMachine.update({
    where: { id: machine.id },
    data: { name: "Press Alpha Renamed", status: "INACTIVE" }
  });
  await prisma.productionShift.update({
    where: { id: shift.id },
    data: { name: "Morning Structured Renamed", status: "INACTIVE" }
  });
  await prisma.user.update({
    where: { id: supervisor.id },
    data: { fullName: "Supervisor Renamed" }
  });

  const historical = await prisma.production.findUniqueOrThrow({ where: { id: createdId } });
  assert.equal(historical.machineName, "Press Alpha");
  assert.equal(historical.shiftName, "Morning Structured");
  assert.equal(historical.supervisorName, supervisor.fullName);

  const historicalDetail = await owner.request
    .get(`/api/v1/productions/${createdId}`)
    .set("Authorization", `Bearer ${owner.token}`);
  assert.equal(historicalDetail.status, 200, JSON.stringify(historicalDetail.body));
  assert.equal(historicalDetail.body.data.machineName, "Press Alpha");
  assert.equal(historicalDetail.body.data.shiftName, "Morning Structured");
  assert.equal(historicalDetail.body.data.supervisorName, supervisor.fullName);
  assert.equal(historicalDetail.body.data.machine.status, "INACTIVE");
  assert.equal(historicalDetail.body.data.structuredShift.status, "INACTIVE");

  const inactiveMachineUse = await owner.request
    .post("/api/v1/productions")
    .set("Authorization", `Bearer ${owner.token}`)
    .send({
      ...productionPayload({
        plantId: a.plant.id,
        brickSizeId: a.brick.id,
        materialId: a.material.id,
        unitId: a.unit.id,
        idempotencyKey: `d01-inactive-machine-${Date.now()}`
      }),
      machineId: machine.id
    });
  assert.equal(inactiveMachineUse.status, 400, JSON.stringify(inactiveMachineUse.body));
  assert.equal(inactiveMachineUse.body.error.code, "PRODUCTION_MACHINE_INVALID");

  const inactiveShiftUse = await owner.request
    .post("/api/v1/productions")
    .set("Authorization", `Bearer ${owner.token}`)
    .send({
      ...productionPayload({
        plantId: a.plant.id,
        brickSizeId: a.brick.id,
        materialId: a.material.id,
        unitId: a.unit.id,
        idempotencyKey: `d01-inactive-shift-${Date.now()}`
      }),
      shiftId: shift.id
    });
  assert.equal(inactiveShiftUse.status, 400, JSON.stringify(inactiveShiftUse.body));
  assert.equal(inactiveShiftUse.body.error.code, "PRODUCTION_SHIFT_INVALID");

  const machineB = await prisma.productionMachine.create({
    data: { tenantId: owner.tenantId, plantId: b.plant.id, name: "Plant B Machine" }
  });
  const shiftB = await prisma.productionShift.create({
    data: { tenantId: owner.tenantId, plantId: b.plant.id, name: "Plant B Shift" }
  });

  const crossPlantMachine = await owner.request
    .post("/api/v1/productions")
    .set("Authorization", `Bearer ${owner.token}`)
    .send({
      ...productionPayload({
        plantId: a.plant.id,
        brickSizeId: a.brick.id,
        materialId: a.material.id,
        unitId: a.unit.id,
        idempotencyKey: `d01-cross-plant-machine-${Date.now()}`
      }),
      machineId: machineB.id
    });
  assert.equal(crossPlantMachine.status, 400, JSON.stringify(crossPlantMachine.body));
  assert.equal(crossPlantMachine.body.error.code, "PRODUCTION_MACHINE_INVALID");

  const crossPlantShift = await owner.request
    .post("/api/v1/productions")
    .set("Authorization", `Bearer ${owner.token}`)
    .send({
      ...productionPayload({
        plantId: a.plant.id,
        brickSizeId: a.brick.id,
        materialId: a.material.id,
        unitId: a.unit.id,
        idempotencyKey: `d01-cross-plant-shift-${Date.now()}`
      }),
      shiftId: shiftB.id
    });
  assert.equal(crossPlantShift.status, 400, JSON.stringify(crossPlantShift.body));
  assert.equal(crossPlantShift.body.error.code, "PRODUCTION_SHIFT_INVALID");

  const foreignMachine = await prisma.productionMachine.create({
    data: { tenantId: otherTenant.tenantId, plantId: foreign.plant.id, name: "Foreign Machine" }
  });
  const foreignShift = await prisma.productionShift.create({
    data: { tenantId: otherTenant.tenantId, plantId: foreign.plant.id, name: "Foreign Shift" }
  });

  const crossTenantMachine = await owner.request
    .post("/api/v1/productions")
    .set("Authorization", `Bearer ${owner.token}`)
    .send({
      ...productionPayload({
        plantId: a.plant.id,
        brickSizeId: a.brick.id,
        materialId: a.material.id,
        unitId: a.unit.id,
        idempotencyKey: `d01-cross-tenant-machine-${Date.now()}`
      }),
      machineId: foreignMachine.id
    });
  assert.equal(crossTenantMachine.status, 400, JSON.stringify(crossTenantMachine.body));
  assert.equal(crossTenantMachine.body.error.code, "PRODUCTION_MACHINE_INVALID");

  const crossTenantShift = await owner.request
    .post("/api/v1/productions")
    .set("Authorization", `Bearer ${owner.token}`)
    .send({
      ...productionPayload({
        plantId: a.plant.id,
        brickSizeId: a.brick.id,
        materialId: a.material.id,
        unitId: a.unit.id,
        idempotencyKey: `d01-cross-tenant-shift-${Date.now()}`
      }),
      shiftId: foreignShift.id
    });
  assert.equal(crossTenantShift.status, 400, JSON.stringify(crossTenantShift.body));
  assert.equal(crossTenantShift.body.error.code, "PRODUCTION_SHIFT_INVALID");

  const noAccessSupervisor = await createSupervisor(owner.tenantId);
  const invalidSupervisor = await owner.request
    .post("/api/v1/productions")
    .set("Authorization", `Bearer ${owner.token}`)
    .send({
      ...productionPayload({
        plantId: a.plant.id,
        brickSizeId: a.brick.id,
        materialId: a.material.id,
        unitId: a.unit.id,
        idempotencyKey: `d01-supervisor-no-access-${Date.now()}`
      }),
      supervisorUserId: noAccessSupervisor.id
    });
  assert.equal(invalidSupervisor.status, 400, JSON.stringify(invalidSupervisor.body));
  assert.equal(invalidSupervisor.body.error.code, "PRODUCTION_SUPERVISOR_PLANT_INVALID");

  const invalidPlan = await owner.request
    .post("/api/v1/productions")
    .set("Authorization", `Bearer ${owner.token}`)
    .send({
      ...productionPayload({
        plantId: a.plant.id,
        brickSizeId: a.brick.id,
        materialId: a.material.id,
        unitId: a.unit.id,
        idempotencyKey: `d01-plan-invalid-${Date.now()}`
      }),
      plannedQuantity: 0
    });
  assert.equal(invalidPlan.status, 422, JSON.stringify(invalidPlan.body));
});
