import test from "node:test";
import assert from "node:assert/strict";
import supertest from "supertest";
import { app } from "../../src/app";
import { testRegistrationPlan } from "../helpers/vendor-test.utils";

test("e2e: customer credit sale supports fully paid, partial, due and outstanding dashboard visibility", async () => {
  const request = supertest(app);
  const mobile = "9" + Math.floor(100000000 + Math.random() * 900000000).toString();
  const plan = await testRegistrationPlan();
  const register = await request.post("/api/v1/auth/register").send({
    businessName: `Customer Credit E2E ${Date.now()}`,
    ownerName: "Owner",
    mobile,
    password: "Password@123",
    ...plan
  });
  assert.equal(register.status, 201, JSON.stringify(register.body));
  const token = register.body.data.accessToken as string;

  const customerRes = await request.post("/api/v1/customers").set("Authorization", `Bearer ${token}`).send({ name: `Credit Buyer ${Date.now()}` });
  assert.equal(customerRes.status, 201);
  const customerId = customerRes.body.data.id as string;

  const baseDate = new Date().toISOString();
  const fullyPaid = await request.post("/api/v1/customer-ledger/sales").set("Authorization", `Bearer ${token}`).send({
    customerId,
    totalAmount: 500,
    receivedAmount: 500,
    paymentMethod: "CASH",
    saleDate: baseDate,
    idempotencyKey: `credit-fully-${Date.now()}`
  });
  assert.ok([200, 201].includes(fullyPaid.status));

  const partial = await request.post("/api/v1/customer-ledger/sales").set("Authorization", `Bearer ${token}`).send({
    customerId,
    totalAmount: 600,
    receivedAmount: 200,
    paymentMethod: "UPI",
    saleDate: baseDate,
    idempotencyKey: `credit-partial-${Date.now()}`
  });
  assert.ok([200, 201].includes(partial.status));

  const due = await request.post("/api/v1/customer-ledger/sales").set("Authorization", `Bearer ${token}`).send({
    customerId,
    totalAmount: 400,
    receivedAmount: 0,
    saleDate: baseDate,
    idempotencyKey: `credit-due-${Date.now()}`
  });
  assert.ok([200, 201].includes(due.status));

  const summary = await request.get(`/api/v1/customer-summary/${customerId}`).set("Authorization", `Bearer ${token}`);
  assert.equal(summary.status, 200);
  assert.equal(String(summary.body.data.currentOutstanding), "800");

  const dashboard = await request.get("/api/v1/customer-summary/dashboard").set("Authorization", `Bearer ${token}`);
  assert.equal(dashboard.status, 200);
  assert.ok(Number(dashboard.body.data.totalOutstanding) >= 800);
  assert.ok(Array.isArray(dashboard.body.data.topOutstandingCustomers));
});
