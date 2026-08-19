import test from "node:test";
import assert from "node:assert/strict";
import supertest from "supertest";
import { app } from "../../src/app";

const randomMobile = () => "9" + Math.floor(100000000 + Math.random() * 900000000).toString();

test("e2e: register -> plant onboarding -> defaults -> login", async () => {
  const request = supertest(app);
  const mobile = randomMobile();
  const email = `e2e_${Date.now()}@example.com`;

  const registerResponse = await request.post("/api/v1/auth/register").send({
    businessName: `E2E Biz ${Date.now()}`,
    ownerName: "E2E Owner",
    mobile,
    email,
    password: "Password@123"
  });

  assert.equal(registerResponse.status, 201);
  assert.equal(registerResponse.body.data.onboarding.nextStep, "PLANT_SETUP");
  assert.equal(registerResponse.body.data.user.fullName, "E2E Owner");
  assert.equal(registerResponse.body.data.user.mobile, mobile);
  assert.equal(registerResponse.body.data.user.email, email);
  assert.equal(registerResponse.body.data.user.tenantId, registerResponse.body.data.tenant.id);
  assert.equal(registerResponse.body.data.user.role.name, "Owner");

  const token = registerResponse.body.data.accessToken as string;

  const tenantResponse = await request
    .get("/api/v1/tenants/me")
    .set("Authorization", `Bearer ${token}`);

  assert.equal(tenantResponse.status, 200);
  assert.equal(tenantResponse.body.data.owner.fullName, "E2E Owner");
  assert.equal(tenantResponse.body.data.owner.mobile, mobile);
  assert.equal(tenantResponse.body.data.owner.email, email);

  const plantResponse = await request
    .post("/api/v1/onboarding/plant")
    .set("Authorization", `Bearer ${token}`)
    .send({
      plantName: `${registerResponse.body.data.tenant.name} - Main Plant`,
      address: "Village-kam, Post-Tiyara",
      state: "Madhya Pradesh",
      district: "Singrauli",
      mobile
    });

  assert.equal(plantResponse.status, 201);
  assert.equal(plantResponse.body.data.onboarding.nextStep, "MASTER_SETUP");

  const defaultsResponse = await request
    .post("/api/v1/onboarding/masters/defaults")
    .set("Authorization", `Bearer ${token}`)
    .send({
      useDefaultBrickSizes: true,
      useDefaultUnits: true,
      useDefaultMaterialTypes: true,
      useDefaultExpenseCategories: true
    });

  assert.equal(defaultsResponse.status, 200);
  assert.equal(defaultsResponse.body.data.nextStep, "COMPLETED");

  const loginResponse = await request.post("/api/v1/auth/login").send({
    identifier: mobile,
    password: "Password@123"
  });

  assert.equal(loginResponse.status, 200);
  assert.equal(loginResponse.body.data.onboarding.nextStep, "COMPLETED");
});