import test from "node:test";
import assert from "node:assert/strict";
import { prisma } from "../../src/core/prisma/client";
import { signAccessToken } from "../../src/modules/auth/utils/jwt";
import { registerTenant } from "../helpers/vendor-test.utils";

test("integration: expense create is idempotent and writes immutable ledger + dashboard summary", async () => {
  const { request, token, tenantId, userId } = await registerTenant();
  const plant = await prisma.plant.create({
    data: { tenantId, name: `Expense Plant ${Date.now()}`, address: "A", state: "MP", district: "Rewa", status: "ACTIVE" }
  });
  await prisma.userPlant.create({ data: { tenantId, userId, plantId: plant.id, isActive: true } });

  const category = await request.post("/api/v1/expense-categories").set("Authorization", `Bearer ${token}`).send({ name: `Diesel ${Date.now()}` });
  assert.equal(category.status, 201);
  const categoryId = category.body.data.id as string;

  const idempotencyKey = `expense-${Date.now()}`;
  const payload = {
    plantId: plant.id,
    categoryId,
    amount: 875,
    expenseDate: new Date().toISOString(),
    paymentMethod: "CASH",
    paymentTimestamp: new Date().toISOString(),
    notes: "field diesel",
    idempotencyKey
  };

  const first = await request.post("/api/v1/expenses").set("Authorization", `Bearer ${token}`).send(payload);
  const second = await request.post("/api/v1/expenses").set("Authorization", `Bearer ${token}`).send(payload);

  assert.equal(first.status, 201);
  assert.equal(second.status, 200);

  const expenses = await prisma.expense.findMany({ where: { tenantId, idempotencyKey } });
  assert.equal(expenses.length, 1);

  const ledgers = await prisma.expenseLedger.findMany({ where: { tenantId, expenseId: expenses[0].id } });
  assert.equal(ledgers.length, 1);
  assert.equal(ledgers[0].ledgerType, "EXPENSE_CREATED");

  const dashboard = await request.get("/api/v1/expense-dashboard").set("Authorization", `Bearer ${token}`);
  assert.equal(dashboard.status, 200);
  assert.ok(Number(dashboard.body.data.todayExpense) >= 875);
});

test("integration: expense update + cancel preserve plant isolation and append-only ledger history", async () => {
  const { request, token, tenantId, userId } = await registerTenant();
  const [plant, blockedPlant] = await Promise.all([
    prisma.plant.create({ data: { tenantId, name: `Expense Plant A ${Date.now()}`, address: "A", state: "MP", district: "Rewa", status: "ACTIVE" } }),
    prisma.plant.create({ data: { tenantId, name: `Expense Plant B ${Date.now()}`, address: "B", state: "MP", district: "Satna", status: "ACTIVE" } })
  ]);
  await prisma.userPlant.create({ data: { tenantId, userId, plantId: plant.id, isActive: true } });

  const cat1 = await request.post("/api/v1/expense-categories").set("Authorization", `Bearer ${token}`).send({ name: `Transport ${Date.now()}` });
  const cat2 = await request.post("/api/v1/expense-categories").set("Authorization", `Bearer ${token}`).send({ name: `Maintenance ${Date.now()}` });
  const expenseRes = await request.post("/api/v1/expenses").set("Authorization", `Bearer ${token}`).send({
    plantId: plant.id,
    categoryId: cat1.body.data.id,
    amount: 400,
    expenseDate: new Date().toISOString(),
    idempotencyKey: `expense-base-${Date.now()}`
  });
  assert.equal(expenseRes.status, 201);
  const expenseId = expenseRes.body.data.id as string;

  const updateRes = await request.patch(`/api/v1/expenses/${expenseId}`).set("Authorization", `Bearer ${token}`).send({
    categoryId: cat2.body.data.id,
    amount: 550,
    notes: "pump repair",
    idempotencyKey: `expense-update-${Date.now()}`
  });
  assert.equal(updateRes.status, 200);

  const cancelKey = `expense-cancel-${Date.now()}`;
  const cancelRes = await request.patch(`/api/v1/expenses/${expenseId}`).set("Authorization", `Bearer ${token}`).send({
    status: "CANCELLED",
    idempotencyKey: cancelKey
  });
  assert.equal(cancelRes.status, 200);

  const replayCancel = await request.patch(`/api/v1/expenses/${expenseId}`).set("Authorization", `Bearer ${token}`).send({
    status: "CANCELLED",
    idempotencyKey: cancelKey
  });
  assert.equal(replayCancel.status, 200);

  const ledgers = await prisma.expenseLedger.findMany({ where: { tenantId, expenseId }, orderBy: { createdAt: "asc" } });
  assert.equal(ledgers.length, 3);
  assert.deepEqual(
    ledgers.map((row) => row.ledgerType),
    ["EXPENSE_CREATED", "EXPENSE_UPDATED", "EXPENSE_CANCELLED"]
  );

  const managerRole = await prisma.role.findFirstOrThrow({ where: { tenantId, name: "Manager" } });
  const manager = await prisma.user.create({
    data: {
      tenantId,
      fullName: "Expense Plant Manager",
      mobile: `8${Math.floor(100000000 + Math.random() * 900000000)}`,
      passwordHash: "not-used",
      roleId: managerRole.id,
      status: "ACTIVE"
    }
  });
  await prisma.userPlant.create({ data: { tenantId, userId: manager.id, plantId: plant.id, isActive: true } });
  const managerSession = await prisma.session.create({
    data: {
      tenantId,
      userId: manager.id,
      refreshTokenId: `mgr-expense-${Date.now()}`,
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

  const forbiddenList = await request.get(`/api/v1/expenses?plantId=${blockedPlant.id}`).set("Authorization", `Bearer ${managerToken}`);
  assert.equal(forbiddenList.status, 403);
});
