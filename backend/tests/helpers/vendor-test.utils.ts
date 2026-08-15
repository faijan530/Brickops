import supertest from "supertest";
import { app } from "../../src/app";
import { prisma } from "../../src/core/prisma/client";

export const randomMobile = () => "9" + Math.floor(100000000 + Math.random() * 900000000).toString();

export const randomGstin = () => {
  const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  const rand = (n: number) => Array.from({ length: n }, () => letters[Math.floor(Math.random() * letters.length)]).join("");
  const digits = (n: number) => Array.from({ length: n }, () => Math.floor(Math.random() * 10)).join("");
  return `23${rand(5)}${digits(4)}${letters[Math.floor(Math.random() * letters.length)]}${rand(1)}Z${Math.floor(Math.random() * 10)}`;
};

export const registerTenant = async () => {
  const request = supertest(app);
  const mobile = randomMobile();
  const email = `vendor_test_${Date.now()}_${Math.floor(Math.random() * 9999)}@example.com`;

  const response = await request.post("/api/v1/auth/register").send({
    businessName: `Vendor Test Biz ${Date.now()}`,
    ownerName: "Vendor Test Owner",
    mobile,
    email,
    password: "Password@123"
  });

  if (response.status !== 201) throw new Error(`register failed: ${response.status}`);

  return {
    request,
    token: response.body.data.accessToken as string,
    tenantId: response.body.data.tenant.id as string,
    userId: response.body.data.user.id as string,
    mobile
  };
};

export const createVendor = async (token: string, payload?: Partial<{ name: string; mobile: string; gstin: string; address: string; district: string; state: string; notes: string }>) => {
  const request = supertest(app);
  const body = {
    name: payload?.name ?? `Vendor ${Date.now()}`,
    mobile: payload?.mobile,
    gstin: payload?.gstin,
    address: payload?.address ?? "Singrauli Main Road",
    district: payload?.district ?? "Singrauli",
    state: payload?.state ?? "Madhya Pradesh",
    notes: payload?.notes
  };

  const response = await request.post("/api/v1/vendors").set("Authorization", `Bearer ${token}`).send(body);
  return response;
};

export const ensureVendorSummaryWithOutstanding = async (tenantId: string, vendorId: string, outstanding: number) => {
  const user = await prisma.user.findFirstOrThrow({ where: { tenantId }, select: { id: true } });
  const existing = await prisma.vendorAccountSummary.findFirst({ where: { tenantId, vendorId } });
  if (existing) {
    await prisma.vendorAccountSummary.update({
      where: { id: existing.id },
      data: { totalPurchase: outstanding, totalPaid: 0, currentOutstanding: outstanding }
    });
  } else {
    await prisma.vendorAccountSummary.create({
      data: {
        tenantId,
        vendorId,
        totalPurchase: outstanding,
        totalPaid: 0,
        currentOutstanding: outstanding
      }
    });
  }

  await prisma.vendorLedger.deleteMany({
    where: { tenantId, vendorId, entryType: "OPENING_BALANCE" }
  });
  await prisma.vendorLedger.create({
    data: {
      tenantId,
      vendorId,
      createdBy: user.id,
      referenceType: "OPENING_BALANCE",
      referenceId: vendorId,
      entryType: "OPENING_BALANCE",
      debit: outstanding,
      credit: 0,
      balanceAfter: outstanding,
      notes: "Test opening due"
    }
  });
};
