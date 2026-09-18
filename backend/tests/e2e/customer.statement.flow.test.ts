import test from "node:test";
import assert from "node:assert/strict";
import supertest from "supertest";
import { app } from "../../src/app";
import { testRegistrationPlan } from "../helpers/vendor-test.utils";

test("e2e: customer statement generation and pdf export flow", async () => {
  const request = supertest(app);
  const plan = await testRegistrationPlan();
  const register = await request.post("/api/v1/auth/register").send({
    businessName: `Statement E2E ${Date.now()}`,
    ownerName: "Owner",
    mobile: "9" + Math.floor(100000000 + Math.random() * 900000000).toString(),
    password: "Password@123",
    ...plan
  });
  assert.equal(register.status, 201, JSON.stringify(register.body));
  const token = register.body.data.accessToken as string;

  const customer = await request.post("/api/v1/customers").set("Authorization", `Bearer ${token}`).send({ name: `Stmt Buyer ${Date.now()}` });
  assert.equal(customer.status, 201);
  const customerId = customer.body.data.id as string;

  const sale = await request.post("/api/v1/customer-ledger/sales").set("Authorization", `Bearer ${token}`).send({
    customerId,
    totalAmount: 900,
    receivedAmount: 300,
    paymentMethod: "UPI",
    saleDate: new Date().toISOString(),
    idempotencyKey: `stmt-e2e-sale-${Date.now()}`
  });
  assert.ok([200, 201].includes(sale.status));

  const statement = await request.get(`/api/v1/customer-statements/${customerId}`).set("Authorization", `Bearer ${token}`);
  assert.equal(statement.status, 200);
  assert.ok(statement.body.data.statement);
  assert.ok(Array.isArray(statement.body.data.ledger.rows));
  assert.equal(Number(statement.body.data.statement.openingBalance), 0);
  assert.equal(Number(statement.body.data.statement.closingBalance), 600);

  const pdf = await request.get(`/api/v1/customer-statements/${customerId}/pdf`).set("Authorization", `Bearer ${token}`);
  assert.equal(pdf.status, 200);
  assert.match(pdf.headers["content-type"] as string, /application\/pdf/);
  assert.match(pdf.headers["content-disposition"] as string, /Statement-all-time\.pdf/);
  assert.equal(pdf.headers["cache-control"], "no-store");
  assert.ok(Number(pdf.headers["content-length"] ?? 0) > 0);
});
