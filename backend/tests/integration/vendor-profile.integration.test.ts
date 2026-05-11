import test from "node:test";
import assert from "node:assert/strict";
import { registerTenant, createVendor, randomGstin, randomMobile } from "../helpers/vendor-test.utils";

test("integration: duplicate vendor mobile returns conflict", async () => {
  const { token } = await registerTenant();
  const mobile = randomMobile();

  const first = await createVendor(token, { name: `Dup Mobile 1 ${Date.now()}`, mobile });
  assert.equal(first.status, 201);

  const second = await createVendor(token, { name: `Dup Mobile 2 ${Date.now()}`, mobile });
  assert.equal(second.status, 409);
  assert.equal(second.body.errorCode, "VENDOR_DUPLICATE_MOBILE");
});

test("integration: duplicate vendor gstin returns conflict", async () => {
  const { token } = await registerTenant();
  const gstin = randomGstin();

  const first = await createVendor(token, { name: `Dup GSTIN 1 ${Date.now()}`, gstin });
  assert.equal(first.status, 201);

  const second = await createVendor(token, { name: `Dup GSTIN 2 ${Date.now()}`, gstin });
  assert.equal(second.status, 409);
  assert.equal(second.body.errorCode, "VENDOR_DUPLICATE_GSTIN");
});

test("integration: vendor search matches name mobile and gstin", async () => {
  const { request, token } = await registerTenant();
  const mobile = randomMobile();
  const gstin = randomGstin();
  const uniqueName = `Searchable Vendor ${Date.now()}`;

  const created = await createVendor(token, { name: uniqueName, mobile, gstin });
  assert.equal(created.status, 201);

  const byName = await request.get(`/api/v1/vendors?search=${encodeURIComponent(uniqueName)}&status=ALL&pageSize=20`).set("Authorization", `Bearer ${token}`);
  assert.equal(byName.status, 200);
  assert.ok(byName.body.data.some((v: { id: string }) => v.id === created.body.data.id));

  const byMobile = await request.get(`/api/v1/vendors?search=${mobile}&status=ALL&pageSize=20`).set("Authorization", `Bearer ${token}`);
  assert.equal(byMobile.status, 200);
  assert.ok(byMobile.body.data.some((v: { id: string }) => v.id === created.body.data.id));

  const byGstin = await request.get(`/api/v1/vendors?search=${gstin}&status=ALL&pageSize=20`).set("Authorization", `Bearer ${token}`);
  assert.equal(byGstin.status, 200);
  assert.ok(byGstin.body.data.some((v: { id: string }) => v.id === created.body.data.id));
});

test("integration: vendor list pagination returns consistent pages", async () => {
  const { request, token } = await registerTenant();
  const prefix = `Pagination Vendor ${Date.now()}`;

  for (let i = 0; i < 5; i += 1) {
    const response = await createVendor(token, { name: `${prefix} ${i}` });
    assert.equal(response.status, 201);
  }

  const page1 = await request.get(`/api/v1/vendors?search=${encodeURIComponent(prefix)}&status=ALL&page=1&pageSize=2`).set("Authorization", `Bearer ${token}`);
  const page2 = await request.get(`/api/v1/vendors?search=${encodeURIComponent(prefix)}&status=ALL&page=2&pageSize=2`).set("Authorization", `Bearer ${token}`);
  const page3 = await request.get(`/api/v1/vendors?search=${encodeURIComponent(prefix)}&status=ALL&page=3&pageSize=2`).set("Authorization", `Bearer ${token}`);

  assert.equal(page1.status, 200);
  assert.equal(page2.status, 200);
  assert.equal(page3.status, 200);
  assert.equal(page1.body.data.length, 2);
  assert.equal(page2.body.data.length, 2);
  assert.equal(page3.body.data.length, 1);

  const p1Ids = new Set(page1.body.data.map((v: { id: string }) => v.id));
  const p2Ids = new Set(page2.body.data.map((v: { id: string }) => v.id));
  for (const id of p1Ids) assert.equal(p2Ids.has(id), false);
});

test("integration: vendor status filtering and soft-delete invisibility", async () => {
  const { request, token } = await registerTenant();

  const active = await createVendor(token, { name: `Filter Active ${Date.now()}` });
  assert.equal(active.status, 201);
  const activeId = active.body.data.id as string;

  const inactive = await createVendor(token, { name: `Filter Inactive ${Date.now()}` });
  assert.equal(inactive.status, 201);
  const inactiveId = inactive.body.data.id as string;

  const inactivate = await request
    .patch(`/api/v1/vendors/${inactiveId}`)
    .set("Authorization", `Bearer ${token}`)
    .send({ status: "INACTIVE" });
  assert.equal(inactivate.status, 200);

  const onlyActive = await request.get("/api/v1/vendors?status=ACTIVE&pageSize=100").set("Authorization", `Bearer ${token}`);
  const onlyInactive = await request.get("/api/v1/vendors?status=INACTIVE&pageSize=100").set("Authorization", `Bearer ${token}`);
  const all = await request.get("/api/v1/vendors?status=ALL&pageSize=100").set("Authorization", `Bearer ${token}`);

  assert.equal(onlyActive.status, 200);
  assert.equal(onlyInactive.status, 200);
  assert.equal(all.status, 200);
  assert.ok(onlyActive.body.data.some((v: { id: string }) => v.id === activeId));
  assert.ok(onlyInactive.body.data.some((v: { id: string }) => v.id === inactiveId));

  const removed = await request.delete(`/api/v1/vendors/${activeId}`).set("Authorization", `Bearer ${token}`);
  assert.equal(removed.status, 200);

  const listAfterSoftDelete = await request.get("/api/v1/vendors?status=ALL&pageSize=100").set("Authorization", `Bearer ${token}`);
  assert.equal(listAfterSoftDelete.status, 200);
  assert.equal(listAfterSoftDelete.body.data.some((v: { id: string }) => v.id === activeId), false);

  const getDeleted = await request.get(`/api/v1/vendors/${activeId}`).set("Authorization", `Bearer ${token}`);
  assert.equal(getDeleted.status, 404);
});

