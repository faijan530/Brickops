import test from "node:test";
import assert from "node:assert/strict";
import supertest from "supertest";
import { app } from "../../src/app";
import { prisma } from "../../src/core/prisma/client";
import { signAccessToken } from "../../src/modules/auth/utils/jwt";

const registerTenant = async () => {
  const request = supertest(app);
  const mobile = "9" + Math.floor(100000000 + Math.random() * 900000000).toString();
  const response = await request.post("/api/v1/auth/register").send({
    businessName: `Staff Test Biz ${Date.now()}`,
    ownerName: "Staff Owner",
    mobile,
    password: "Password@123"
  });

  if (response.status !== 201) throw new Error(`register failed: ${response.status}`);
  return {
    request,
    token: response.body.data.accessToken as string,
    tenantId: response.body.data.tenant.id as string,
    userId: response.body.data.user.id as string
  };
};

test("integration: staff management lifecycle and security validations", async () => {
  const { request, token, tenantId, userId } = await registerTenant();

  // 1. Setup plants
  const plantA = await prisma.plant.create({
    data: { tenantId, name: `Plant A ${Date.now()}`, address: "A", state: "MP", district: "Rewa", status: "ACTIVE" }
  });
  const plantB = await prisma.plant.create({
    data: { tenantId, name: `Plant B ${Date.now()}`, address: "B", state: "MP", district: "Satna", status: "ACTIVE" }
  });

  // Assign owner user to Plant A
  await prisma.userPlant.create({ data: { tenantId, userId, plantId: plantA.id, isActive: true } });

  // Get roles list
  const rolesRes = await request.get("/api/v1/staff/options/roles").set("Authorization", `Bearer ${token}`);
  assert.equal(rolesRes.status, 200);
  const managerRole = rolesRes.body.data.find((r: any) => r.name === "Manager");
  const cashierRole = rolesRes.body.data.find((r: any) => r.name === "Cashier");
  assert.ok(managerRole);
  assert.ok(cashierRole);

  const managerMobile = "9" + Math.floor(100000000 + Math.random() * 900000000).toString();
  const managerEmail = `manager-${Date.now()}@example.com`;

  // 2. Create Staff member without Cashier
  const newStaffRes = await request
    .post("/api/v1/staff")
    .set("Authorization", `Bearer ${token}`)
    .send({
      fullName: "Rahul Manager",
      mobile: managerMobile,
      email: managerEmail,
      roleId: managerRole.id,
      plantIds: [plantA.id],
      password: "Password@123",
      status: "ACTIVE",
      createCashier: false
    });
  assert.equal(newStaffRes.status, 201);
  const staffId = newStaffRes.body.data.id;

  // Verify DB record and relation
  const dbUser = await prisma.user.findUnique({
    where: { id: staffId },
    include: { memberships: true, role: true }
  });
  assert.equal(dbUser?.fullName, "Rahul Manager");
  assert.equal(dbUser?.role.name, "Manager");
  assert.equal(dbUser?.memberships.length, 1);
  assert.equal(dbUser?.memberships[0].plantId, plantA.id);

  // Verify Audit Log
  const staffCreatedLog = await prisma.auditLog.findFirst({
    where: { tenantId, action: "STAFF_CREATED", entityId: staffId }
  });
  assert.ok(staffCreatedLog);

  const cashierMobile = "9" + Math.floor(100000000 + Math.random() * 900000000).toString();
  const cashierEmail = `cashier-${Date.now()}@example.com`;

  // 3. Create Staff member WITH Cashier Account atomically
  const newCashierStaffRes = await request
    .post("/api/v1/staff")
    .set("Authorization", `Bearer ${token}`)
    .send({
      fullName: "Aman Cashier",
      mobile: cashierMobile,
      email: cashierEmail,
      roleId: cashierRole.id,
      plantIds: [plantA.id, plantB.id],
      password: "Password@123",
      status: "ACTIVE",
      createCashier: true,
      cashierPlantId: plantA.id,
      openingBalance: 1500
    });
  assert.equal(newCashierStaffRes.status, 201);
  const cashierStaffId = newCashierStaffRes.body.data.id;

  // Verify Cashier account exists
  const dbCashier = await prisma.cashier.findFirst({
    where: { tenantId, userId: cashierStaffId, plantId: plantA.id }
  });
  assert.ok(dbCashier);
  assert.equal(Number(dbCashier.openingBalance), 1500);

  // Verify Cashier Ledger opening entry exists
  const openingLedger = await prisma.cashierLedger.findFirst({
    where: { tenantId, cashierId: dbCashier.id, transactionType: "OPENING_BALANCE" }
  });
  assert.ok(openingLedger);
  assert.equal(Number(openingLedger.creditAmount), 1500);

  // Verify Cashier created Audit Log exists
  const cashierCreatedLog = await prisma.auditLog.findFirst({
    where: { tenantId, action: "STAFF_CASHIER_CREATED", entityId: dbCashier.id }
  });
  assert.ok(cashierCreatedLog);

  // 4. Query eligible user filter endpoint
  // Aman Cashier is already a cashier at Plant A, so they should NOT show up for Plant A eligible list
  const eligibleResA = await request
    .get(`/api/v1/cashiers/users?plantId=${plantA.id}`)
    .set("Authorization", `Bearer ${token}`);
  assert.equal(eligibleResA.status, 200);
  const listA = eligibleResA.body.data;
  // Aman Cashier is excluded
  assert.equal(listA.find((u: any) => u.id === cashierStaffId), undefined);
  // Rahul Manager is included
  assert.ok(listA.find((u: any) => u.id === staffId));

  // Aman Cashier is assigned to Plant B but not a cashier there, so they should show up for Plant B eligible list
  const eligibleResB = await request
    .get(`/api/v1/cashiers/users?plantId=${plantB.id}`)
    .set("Authorization", `Bearer ${token}`);
  assert.equal(eligibleResB.status, 200);
  const listB = eligibleResB.body.data;
  assert.ok(listB.find((u: any) => u.id === cashierStaffId));

  // 5. Update Staff: block plant removal if active cashier
  // Attempt to remove Plant A membership for Aman Cashier (should fail since cashier account is active at Plant A)
  const badEditRes = await request
    .patch(`/api/v1/staff/${cashierStaffId}`)
    .set("Authorization", `Bearer ${token}`)
    .send({
      plantIds: [plantB.id] // Omitting Plant A
    });
  assert.equal(badEditRes.status, 400);
  assert.equal(badEditRes.body.error.code, "ACTIVE_CASHIER_PLANT_REMOVAL_RESTRICTED");

  // 6. Last Owner demotion/deactivation checks
  // Try to demote Owner user (should fail)
  const demoteOwnerRes = await request
    .patch(`/api/v1/staff/${userId}`)
    .set("Authorization", `Bearer ${token}`)
    .send({
      roleId: managerRole.id
    });
  assert.equal(demoteOwnerRes.status, 400);
  assert.equal(demoteOwnerRes.body.error.code, "LAST_OWNER_PROTECTION");

  // 7. Deactivate Staff member: atomically deactivates cashier and revokes session
  const activeSessionBefore = await prisma.session.findFirst({
    where: { userId: cashierStaffId, status: "ACTIVE" }
  });

  const deactRes = await request
    .patch(`/api/v1/staff/${cashierStaffId}`)
    .set("Authorization", `Bearer ${token}`)
    .send({
      status: "INACTIVE"
    });
  assert.equal(deactRes.status, 200);

  // Verify staff status updated to INACTIVE
  const dbUserDeact = await prisma.user.findUnique({ where: { id: cashierStaffId } });
  assert.equal(dbUserDeact?.status, "INACTIVE");

  // Verify cashier account atomically deactivated
  const dbCashierDeact = await prisma.cashier.findFirst({
    where: { tenantId, userId: cashierStaffId, plantId: plantA.id }
  });
  assert.equal(dbCashierDeact?.isActive, false);

  // Verify cashier deactivation audit log recorded
  const cashierDeactLog = await prisma.auditLog.findFirst({
    where: { tenantId, action: "STAFF_CASHIER_DEACTIVATED", entityId: dbCashierDeact?.id }
  });
  assert.ok(cashierDeactLog);

  // Verify sessions revoked
  if (activeSessionBefore) {
    const sessionAfter = await prisma.session.findUnique({ where: { id: activeSessionBefore.id } });
    assert.equal(sessionAfter?.status, "REVOKED");
  }

  // 8. Role-based security validation
  const staffSession = await prisma.session.create({
    data: {
      tenantId,
      userId: staffId,
      refreshTokenId: `refresh-${Date.now()}`,
      status: "ACTIVE",
      expiresAt: new Date(Date.now() + 3600 * 1000)
    }
  });

  const managerToken = signAccessToken({
    sub: staffId,
    tenantId,
    roleId: managerRole.id,
    roleName: "Manager",
    sessionId: staffSession.id
  });

  const forbiddenList = await request.get("/api/v1/staff").set("Authorization", `Bearer ${managerToken}`);
  assert.equal(forbiddenList.status, 403);
});
