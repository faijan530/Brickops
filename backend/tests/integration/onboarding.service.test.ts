import test from "node:test";
import assert from "node:assert/strict";
import { OnboardingService } from "../../src/modules/onboarding/service/onboarding.service";
import { AuthService } from "../../src/modules/auth/service/auth.service";

const randomMobile = () => "9" + Math.floor(100000000 + Math.random() * 900000000).toString();

test("integration: onboarding service creates plant and defaults", async () => {
  const authService = new AuthService();
  const onboardingService = new OnboardingService();

  const mobile = randomMobile();
  const register = await authService.register({
    businessName: `IntTest Biz ${Date.now()}`,
    ownerName: "Integration Owner",
    mobile,
    password: "Password@123"
  });

  assert.equal(register.onboarding.nextStep, "PLANT_SETUP");

  const plantResult = await onboardingService.createFirstPlant({
    tenantId: register.tenant.id,
    userId: register.user.id,
    plantName: `${register.tenant.name} - Main Plant`,
    address: "Village-kam, Post-Tiyara",
    state: "Madhya Pradesh",
    district: "Singrauli"
  });

  assert.equal(plantResult.onboarding.nextStep, "MASTER_SETUP");

  const complete = await onboardingService.applyDefaultMasters({
    tenantId: register.tenant.id,
    userId: register.user.id,
    useDefaultBrickSizes: true,
    useDefaultUnits: true,
    useDefaultMaterialTypes: true,
    useDefaultExpenseCategories: true
  });

  assert.equal(complete.nextStep, "COMPLETED");
  assert.equal(complete.completed, true);
});