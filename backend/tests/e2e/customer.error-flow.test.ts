import test from "node:test";
import assert from "node:assert/strict";
import supertest from "supertest";
import { app } from "../../src/app";
import { testRegistrationPlan } from "../helpers/vendor-test.utils";

const randomMobile = () => "9" + Math.floor(100000000 + Math.random() * 900000000).toString();

test("e2e: duplicate customer mobile should return standardized conflict response", async () => {
  const request = supertest(app);
  const mobile = randomMobile();
  const plan = await testRegistrationPlan();

  const registerResponse = await request.post("/api/v1/auth/register").send({
    businessName: `Err Flow Biz ${Date.now()}`,
    ownerName: "Error Flow Owner",
    mobile,
    password: "Password@123",
    ...plan
  });

  assert.equal(registerResponse.status, 201, JSON.stringify(registerResponse.body));
  const token = registerResponse.body.data.accessToken as string;

  const plantResponse = await request
    .post("/api/v1/onboarding/plant")
    .set("Authorization", `Bearer ${token}`)
    .send({
      plantName: `${registerResponse.body.data.tenant.name} - Main Plant`,
      address: "Village-kam, Post-Tiyara",
      state: "Madhya Pradesh",
      district: "Singrauli"
    });

  assert.equal(plantResponse.status, 201);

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

  const customerMobile = "7999109861";

  const first = await request
    .post("/api/v1/customers")
    .set("Authorization", `Bearer ${token}`)
    .send({
      name: "Customer One",
      mobile: customerMobile,
      district: "Singrauli",
      state: "MP"
    });

  assert.equal(first.status, 201);

  const duplicate = await request
    .post("/api/v1/customers")
    .set("Authorization", `Bearer ${token}`)
    .send({
      name: "Customer Duplicate",
      mobile: customerMobile,
      district: "Rewa",
      state: "MP"
    });

  assert.equal(duplicate.status, 409);
  assert.equal(duplicate.body.success, false);
  assert.equal(duplicate.body.error.code, "CUSTOMER_DUPLICATE_MOBILE");
  assert.equal(duplicate.body.error.field, undefined);
  assert.equal(duplicate.body.error.statusCode, 409);
  assert.equal(duplicate.body.error.userMessage, "Customer mobile number already exists");
  assert.equal(duplicate.body.errorCode, "CUSTOMER_DUPLICATE_MOBILE");
  assert.equal(duplicate.body.message, "Customer mobile number already exists");
});
