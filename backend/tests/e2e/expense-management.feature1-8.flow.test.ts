import test from "node:test";
import assert from "node:assert/strict";
import supertest from "supertest";
import { app } from "../../src/app";
import { prisma } from "../../src/core/prisma/client";
import { testRegistrationPlan } from "../helpers/vendor-test.utils";

test("e2e: expense entry + replay-safe create + dashboard + reports remain consistent", async () => {
  const request = supertest(app);
  const mobile = "9" + Math.floor(100000000 + Math.random() * 900000000).toString();
  const plan = await testRegistrationPlan();
  const register = await request.post("/api/v1/auth/register").send({
    businessName: `Expense E2E ${Date.now()}`,
    ownerName: "Owner",
    mobile,
    password: "Password@123",
    ...plan
  });
  assert.equal(register.status, 201, JSON.stringify(register.body));

  const token = register.body.data.accessToken as string;
  const tenantId = register.body.data.tenant.id as string;
  const userId = register.body.data.user.id as string;

  const plant = await prisma.plant.create({
    data: { tenantId, name: `Expense Flow Plant ${Date.now()}`, address: "A", state: "MP", district: "Rewa", status: "ACTIVE" }
  });
  await prisma.userPlant.create({ data: { tenantId, userId, plantId: plant.id, isActive: true } });

  const category = await request.post("/api/v1/expense-categories").set("Authorization", `Bearer ${token}`).send({
    name: `Expense Flow Category ${Date.now()}`
  });
  assert.equal(category.status, 201);

  const expensePayload = {
    plantId: plant.id,
    categoryId: category.body.data.id,
    amount: 640,
    expenseDate: new Date().toISOString(),
    paymentMethod: "UPI",
    paymentTimestamp: new Date().toISOString(),
    paymentNotes: "upi ref",
    notes: "transport expense",
    idempotencyKey: `expense-flow-${Date.now()}`
  };

  const created = await request.post("/api/v1/expenses").set("Authorization", `Bearer ${token}`).send(expensePayload);
  const replay = await request.post("/api/v1/expenses").set("Authorization", `Bearer ${token}`).send(expensePayload);
  assert.equal(created.status, 201);
  assert.equal(replay.status, 200);

  const expenseId = created.body.data.id as string;
  const detail = await request.get(`/api/v1/expenses/${expenseId}`).set("Authorization", `Bearer ${token}`);
  assert.equal(detail.status, 200);
  assert.equal(detail.body.data.ledgers.length, 1);

  const dashboard = await request.get("/api/v1/expense-dashboard").set("Authorization", `Bearer ${token}`);
  assert.equal(dashboard.status, 200);
  assert.ok(Number(dashboard.body.data.monthlyExpense) >= 640);

  const dailyReport = await request.get("/api/v1/expense-reports/daily").set("Authorization", `Bearer ${token}`);
  const monthlyReport = await request.get("/api/v1/expense-reports/monthly").set("Authorization", `Bearer ${token}`);
  const plantWiseReport = await request.get("/api/v1/expense-reports/plant-wise").set("Authorization", `Bearer ${token}`);
  assert.equal(dailyReport.status, 200);
  assert.equal(monthlyReport.status, 200);
  assert.equal(plantWiseReport.status, 200);

  const syncSnapshot = await request.get(`/api/v1/expense-sync?plantId=${plant.id}`).set("Authorization", `Bearer ${token}`);
  assert.equal(syncSnapshot.status, 200);
  assert.ok(syncSnapshot.body.data.categories.length >= 1);
  assert.ok(syncSnapshot.body.data.recentExpenses.length >= 1);
});
