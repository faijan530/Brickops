import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import test from "node:test";
import { prisma } from "../../src/core/prisma/client";
import { signAccessToken } from "../../src/modules/auth/utils/jwt";
import {
  randomGstin,
  randomMobile,
  registerTenant
} from "../helpers/vendor-test.utils";

test("integration: A02 tenant profile is owner-controlled, validated and snapshot-safe", async () => {
  const owner = await registerTenant();
  const otherTenant = await registerTenant();

  const initial = await owner.request
    .get("/api/v1/tenants/me/profile")
    .set("Authorization", `Bearer ${owner.token}`);

  assert.equal(initial.status, 200, JSON.stringify(initial.body));
  assert.equal(initial.body.data.id, owner.tenantId);
  assert.equal(initial.body.data.defaultTimezone, "Asia/Kolkata");
  assert.equal(initial.body.data.defaultLocale, "en-IN");
  assert.equal(initial.body.data.legalName, null);
  assert.equal(initial.body.data.address, null);
  assert.equal(initial.body.data.state, null);
  assert.equal(initial.body.data.district, null);
  assert.equal(initial.body.data.pincode, null);
  assert.equal(initial.body.data.mobile, owner.mobile);

  // Existing tenants upgraded from Phase 2 may have all newly-added optional
  // profile fields unset. Reading that legacy shape must remain valid.
  await prisma.tenant.update({
    where: { id: otherTenant.tenantId },
    data: {
      legalName: null,
      address: null,
      state: null,
      district: null,
      pincode: null,
      mobile: null,
      email: null
    }
  });
  const legacyProfile = await otherTenant.request
    .get("/api/v1/tenants/me/profile")
    .set("Authorization", `Bearer ${otherTenant.token}`);
  assert.equal(legacyProfile.status, 200);
  assert.equal(legacyProfile.body.data.mobile, null);
  assert.equal(legacyProfile.body.data.email, null);
  assert.equal(legacyProfile.body.data.defaultTimezone, "Asia/Kolkata");
  assert.equal(legacyProfile.body.data.defaultLocale, "en-IN");

  const originalBusinessName = initial.body.data.businessName as string;
  const partial = await owner.request
    .patch("/api/v1/tenants/me/profile")
    .set("Authorization", `Bearer ${owner.token}`)
    .send({
      legalName: "A02 Bricks Private Limited",
      address: "Industrial Area, Pune",
      state: "Maharashtra",
      district: "Pune",
      pincode: "411001",
      defaultTimezone: "Asia/Kolkata"
    });

  assert.equal(partial.status, 200, JSON.stringify(partial.body));
  assert.equal(partial.body.data.businessName, originalBusinessName, "partial update must preserve omitted fields");
  assert.equal(partial.body.data.legalName, "A02 Bricks Private Limited");
  assert.equal(partial.body.data.pincode, "411001");

  const profilePlant = await prisma.plant.create({
    data: {
      tenantId: owner.tenantId,
      name: `A02 Profile Plant ${randomUUID().slice(0, 8)}`,
      address: "Plant Fallback Address",
      state: "Maharashtra",
      district: "Pune",
      status: "ACTIVE"
    }
  });
  const invoiceProfileFallback = await owner.request
    .get(`/api/v1/invoices/profile?plantId=${profilePlant.id}`)
    .set("Authorization", `Bearer ${owner.token}`);
  assert.equal(invoiceProfileFallback.status, 200, JSON.stringify(invoiceProfileFallback.body));
  assert.equal(invoiceProfileFallback.body.data.businessName, originalBusinessName);
  assert.equal(invoiceProfileFallback.body.data.legalName, "A02 Bricks Private Limited");
  assert.equal(invoiceProfileFallback.body.data.addressLine1, "Industrial Area, Pune");
  assert.equal(invoiceProfileFallback.body.data.state, "Maharashtra");
  assert.equal(invoiceProfileFallback.body.data.district, "Pune");
  assert.equal(invoiceProfileFallback.body.data.postalCode, "411001");

  for (const body of [
    { defaultTimezone: "Not/A-Timezone" },
    { defaultLocale: "hi-IN" },
    { gstin: "INVALID" },
    { pincode: "4110" }
  ]) {
    const invalid = await owner.request
      .patch("/api/v1/tenants/me/profile")
      .set("Authorization", `Bearer ${owner.token}`)
      .send(body);
    assert.equal(invalid.status, 422, `expected validation failure for ${JSON.stringify(body)}`);
  }

  // /me/profile never accepts a tenant identity from the request body.
  const spoof = await otherTenant.request
    .patch("/api/v1/tenants/me/profile")
    .set("Authorization", `Bearer ${otherTenant.token}`)
    .send({ tenantId: owner.tenantId, businessName: "Cross Tenant Mutation" });

  assert.equal(spoof.status, 422);

  const ownerAfterSpoof = await owner.request
    .get("/api/v1/tenants/me/profile")
    .set("Authorization", `Bearer ${owner.token}`);
  assert.equal(ownerAfterSpoof.status, 200);
  assert.equal(ownerAfterSpoof.body.data.businessName, originalBusinessName);

  // Non-owner users can read their own tenant profile but cannot mutate it.
  const managerRole = await prisma.role.findFirstOrThrow({
    where: { tenantId: owner.tenantId, name: "Manager" }
  });
  const manager = await prisma.user.create({
    data: {
      tenantId: owner.tenantId,
      fullName: "A02 Manager",
      mobile: randomMobile(),
      passwordHash: "not-used-by-token-test",
      roleId: managerRole.id,
      status: "ACTIVE"
    }
  });
  const managerSession = await prisma.session.create({
    data: {
      tenantId: owner.tenantId,
      userId: manager.id,
      refreshTokenId: `a02-manager-${randomUUID()}`,
      status: "ACTIVE",
      expiresAt: new Date(Date.now() + 60 * 60 * 1000)
    }
  });
  const managerToken = signAccessToken({
    sub: manager.id,
    tenantId: owner.tenantId,
    roleId: managerRole.id,
    roleName: "Manager",
    sessionId: managerSession.id
  });

  const managerRead = await owner.request
    .get("/api/v1/tenants/me/profile")
    .set("Authorization", `Bearer ${managerToken}`);
  assert.equal(managerRead.status, 200);
  assert.equal(managerRead.body.data.id, owner.tenantId);

  const managerPatch = await owner.request
    .patch("/api/v1/tenants/me/profile")
    .set("Authorization", `Bearer ${managerToken}`)
    .send({ businessName: "Manager Must Not Rename" });
  assert.equal(managerPatch.status, 403);

  // GSTIN remains globally unique and is normalized before persistence.
  const gstin = randomGstin();
  const ownerGstin = await owner.request
    .patch("/api/v1/tenants/me/profile")
    .set("Authorization", `Bearer ${owner.token}`)
    .send({ gstin: gstin.toLowerCase() });
  assert.equal(ownerGstin.status, 200);
  assert.equal(ownerGstin.body.data.gstin, gstin);

  const duplicateGstin = await otherTenant.request
    .patch("/api/v1/tenants/me/profile")
    .set("Authorization", `Bearer ${otherTenant.token}`)
    .send({ gstin });
  assert.equal(duplicateGstin.status, 409);
  assert.equal(duplicateGstin.body.error.code, "TENANT_DUPLICATE_GSTIN");

  // Historical invoice snapshots are immutable with respect to profile edits.
  const plant = profilePlant;
  const customer = await prisma.customer.create({
    data: {
      tenantId: owner.tenantId,
      name: `A02 Customer ${randomUUID().slice(0, 8)}`
    }
  });
  const sale = await prisma.sale.create({
    data: {
      tenantId: owner.tenantId,
      plantId: plant.id,
      customerId: customer.id,
      paymentStatus: "PAID",
      invoiceType: "GST",
      invoiceNumber: `A02-${randomUUID().slice(0, 8)}`,
      salesDate: new Date("2026-09-01T00:00:00.000Z"),
      subtotalAmount: 1000,
      transportCharge: 0,
      taxableAmount: 1000,
      gstAmount: 180,
      paidAmount: 1180,
      dueAmount: 0,
      totalAmount: 1180,
      createdBy: owner.userId
    }
  });
  const snapshot = await prisma.invoiceSnapshot.create({
    data: {
      tenantId: owner.tenantId,
      saleId: sale.id,
      plantId: plant.id,
      customerName: "Historical Customer",
      customerGstin: "27AAAAA0000A1Z5",
      customerAddress: "Historical Address",
      invoiceType: "GST",
      invoiceNumber: sale.invoiceNumber!,
      salesDate: sale.salesDate,
      subtotalAmount: 1000,
      transportCharge: 0,
      taxableAmount: 1000,
      gstAmount: 180,
      totalAmount: 1180,
      paidAmount: 1180,
      dueAmount: 0
    }
  });
  const snapshotBefore = await prisma.invoiceSnapshot.findUniqueOrThrow({ where: { id: snapshot.id } });

  const rename = await owner.request
    .patch("/api/v1/tenants/me/profile")
    .set("Authorization", `Bearer ${owner.token}`)
    .send({
      businessName: "A02 Updated Business",
      legalName: "A02 Updated Legal Name",
      address: "Updated Registered Address",
      gstin
    });
  assert.equal(rename.status, 200);

  const snapshotAfter = await prisma.invoiceSnapshot.findUniqueOrThrow({ where: { id: snapshot.id } });
  assert.deepEqual(snapshotAfter, snapshotBefore, "tenant profile changes must not rewrite historical invoice snapshots");
});
