import assert from "node:assert/strict";
import supertest from "supertest";
import { app } from "../../src/app";
import { prisma } from "../../src/core/prisma/client";
import { hashPassword } from "../../src/modules/auth/utils/password";

export const configurePlatformTestSecrets = () => {
  process.env.PLATFORM_ADMIN_JWT_ACCESS_SECRET = "p2a02-test-only-platform-access-secret-123456789";
  process.env.PLATFORM_ADMIN_JWT_REFRESH_SECRET = "p2a02-test-only-platform-refresh-secret-123456789";
  process.env.PLATFORM_ADMIN_MFA_ENCRYPTION_KEY = "p2a02-test-only-mfa-encryption-key-123456789";
};

export async function createPlatformAdminSession(role: "SUPER_ADMIN" | "SUPPORT_ADMIN" = "SUPER_ADMIN") {
  configurePlatformTestSecrets();
  const request = supertest(app);
  const suffix = `${Date.now()}_${Math.floor(Math.random() * 1_000_000)}`;
  const password = "Platform@Test12345";
  const email = `p2a02_${role.toLowerCase()}_${suffix}@example.com`;
  const admin = await prisma.platformAdmin.create({
    data: {
      fullName: `P2A-02 ${role}`,
      email,
      passwordHash: await hashPassword(password),
      role,
      permissions: []
    }
  });
  const login = await request.post("/api/v1/platform-admin/auth/login").send({ email, password });
  assert.equal(login.status, 200, JSON.stringify(login.body));
  assert.equal(login.body.data.mfaRequired, false);
  assert.ok(login.body.data.accessToken);
  return { request, admin, token: login.body.data.accessToken as string, refreshToken: login.body.data.refreshToken as string };
}

export async function createSaasPlanViaApi(token: string, overrides?: Partial<{
  code: string;
  name: string;
  billingCycle: "MONTHLY" | "YEARLY" | "CUSTOM";
  price: number;
  currency: string;
  trialDays: number;
  maxPlants: number | null;
  maxUsers: number | null;
  features: Record<string, boolean>;
  isPublic: boolean;
  sortOrder: number;
}>) {
  const request = supertest(app);
  const suffix = `${Date.now()}${Math.floor(Math.random() * 100000)}`;
  const response = await request
    .post("/api/v1/platform-admin/plans")
    .set("Authorization", `Bearer ${token}`)
    .send({
      code: overrides?.code ?? `P2A${suffix}`,
      name: overrides?.name ?? `P2A Plan ${suffix}`,
      billingCycle: overrides?.billingCycle ?? "MONTHLY",
      price: overrides?.price ?? 1499,
      currency: overrides?.currency ?? "INR",
      trialDays: overrides?.trialDays ?? 0,
      maxPlants: overrides?.maxPlants ?? null,
      maxUsers: overrides?.maxUsers ?? null,
      features: overrides?.features ?? { advancedReports: true, exports: true, offlinePwa: true, notifications: true, transport: true },
      isPublic: overrides?.isPublic ?? false,
      sortOrder: overrides?.sortOrder ?? 100
    });
  assert.equal(response.status, 201, JSON.stringify(response.body));
  return response.body.data as { id: string; code: string };
}
