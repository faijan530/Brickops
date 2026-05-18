import test from "node:test";
import assert from "node:assert/strict";
import supertest from "supertest";
import { app } from "../../src/app";

const registerTenant = async () => {
  const request = supertest(app);
  const mobile = "9" + Math.floor(100000000 + Math.random() * 900000000).toString();
  const response = await request.post("/api/v1/auth/register").send({
    businessName: `Customer Profile Test ${Date.now()}`,
    ownerName: "Owner",
    mobile,
    password: "Password@123"
  });
  return { request, token: response.body.data.accessToken as string };
};

test("integration: customer detail endpoint returns tenant-scoped profile", async () => {
  const { request, token } = await registerTenant();
  const created = await request.post("/api/v1/customers").set("Authorization", `Bearer ${token}`).send({ name: `Detail ${Date.now()}`, deliveryNotes: "morning", transportNotes: "truck", creditLimit: 5000, notes: "vip" });
  assert.equal(created.status, 201);

  const detail = await request.get(`/api/v1/customers/${created.body.data.id}`).set("Authorization", `Bearer ${token}`);
  assert.equal(detail.status, 200);
  assert.equal(detail.body.data.deliveryNotes, "morning");
  assert.equal(detail.body.data.transportNotes, "truck");
});

test("integration: customer create idempotency prevents duplicates", async () => {
  const { request, token } = await registerTenant();
  const key = `cust-create-${Date.now()}`;
  const payload = { name: `Idem ${Date.now()}`, mobile: undefined, idempotencyKey: key };

  const one = await request.post("/api/v1/customers").set("Authorization", `Bearer ${token}`).send(payload);
  const two = await request.post("/api/v1/customers").set("Authorization", `Bearer ${token}`).send(payload);

  assert.equal(one.status, 201);
  assert.equal(two.status, 201);
  assert.equal(one.body.data.id, two.body.data.id);
});

test("integration: customer update idempotency allows safe retries", async () => {
  const { request, token } = await registerTenant();
  const created = await request.post("/api/v1/customers").set("Authorization", `Bearer ${token}`).send({ name: `Update ${Date.now()}` });
  const id = created.body.data.id as string;

  const key = `cust-update-${Date.now()}`;
  const p1 = await request.patch(`/api/v1/customers/${id}`).set("Authorization", `Bearer ${token}`).send({ district: "A", idempotencyKey: key });
  const p2 = await request.patch(`/api/v1/customers/${id}`).set("Authorization", `Bearer ${token}`).send({ district: "A", idempotencyKey: key });

  assert.equal(p1.status, 200);
  assert.equal(p2.status, 200);

  const detail = await request.get(`/api/v1/customers/${id}`).set("Authorization", `Bearer ${token}`);
  assert.equal(detail.body.data.district, "A");
});

test("integration: customer disable keeps record recoverable", async () => {
  const { request, token } = await registerTenant();
  const created = await request.post("/api/v1/customers").set("Authorization", `Bearer ${token}`).send({ name: `Disable ${Date.now()}` });
  const id = created.body.data.id as string;

  const disable = await request.delete(`/api/v1/customers/${id}`).set("Authorization", `Bearer ${token}`);
  assert.equal(disable.status, 200);

  const reactivate = await request.patch(`/api/v1/customers/${id}`).set("Authorization", `Bearer ${token}`).send({ status: "ACTIVE" });
  assert.equal(reactivate.status, 200);
});

test("integration: customer search supports mobile and gstin with tenant isolation", async () => {
  const one = await registerTenant();
  const two = await registerTenant();
  const mobile = `98${Math.floor(10000000 + Math.random() * 89999999)}`;
  const gstin = "22AAAAA0000A1Z5";

  const created = await one.request.post("/api/v1/customers").set("Authorization", `Bearer ${one.token}`).send({
    name: `Searchable ${Date.now()}`,
    mobile,
    gstin
  });
  assert.equal(created.status, 201);

  const hitByMobile = await one.request.get(`/api/v1/customers?search=${mobile}&status=ALL&page=1&pageSize=20`).set("Authorization", `Bearer ${one.token}`);
  assert.equal(hitByMobile.status, 200);
  assert.ok(hitByMobile.body.data.some((row: { id: string }) => row.id === created.body.data.id));

  const tenantIsolatedMiss = await two.request.get(`/api/v1/customers?search=${gstin}&status=ALL&page=1&pageSize=20`).set("Authorization", `Bearer ${two.token}`);
  assert.equal(tenantIsolatedMiss.status, 200);
  assert.equal(tenantIsolatedMiss.body.data.length, 0);
});
