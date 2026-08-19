import test from "node:test";
import assert from "node:assert/strict";
import { prisma } from "../../src/core/prisma/client";
import { createPlatformAdminSession, configurePlatformTestSecrets } from "../helpers/platform-admin-test.utils";

configurePlatformTestSecrets();
const auth = (token: string) => ({ Authorization: `Bearer ${token}` });
const mobile = () => "9" + Math.floor(100000000 + Math.random() * 900000000).toString();

test("P2A-03 platform enquiries: Super Admin can search and progress public leads while Support Admin stays read-only", async () => {
  const superAdmin = await createPlatformAdminSession("SUPER_ADMIN");
  const supportAdmin = await createPlatformAdminSession("SUPPORT_ADMIN");
  const leadMobile = mobile();

  const created = await superAdmin.request
    .post("/api/v1/public/leads")
    .set("x-brickops-source-page", "/book-demo")
    .send({
      name: "Platform Lead Test",
      mobile: leadMobile,
      businessName: "Lead Test Bricks",
      cityDistrict: "Singrauli",
      state: "Madhya Pradesh",
      numberOfPlants: 2,
      message: "Need BrickOps demo",
      utmSource: "field-sales",
      consent: true
    });
  assert.equal(created.status, 201, JSON.stringify(created.body));
  const leadId = created.body.data.enquiryId as string;

  const superList = await superAdmin.request
    .get(`/api/v1/platform-admin/leads?search=${encodeURIComponent(leadMobile)}&status=NEW`)
    .set(auth(superAdmin.token));
  assert.equal(superList.status, 200, JSON.stringify(superList.body));
  const lead = superList.body.data.rows.find((row: { id: string }) => row.id === leadId);
  assert.ok(lead, "new public enquiry must be visible in Platform Admin");
  assert.equal(lead.mobile, leadMobile);
  assert.equal(lead.sourcePage, "/book-demo");
  assert.equal(lead.status, "NEW");

  const supportList = await supportAdmin.request
    .get(`/api/v1/platform-admin/leads?search=${encodeURIComponent(leadMobile)}`)
    .set(auth(supportAdmin.token));
  assert.equal(supportList.status, 200, JSON.stringify(supportList.body));
  assert.equal(supportList.body.data.rows.some((row: { id: string }) => row.id === leadId), true);

  const supportMutation = await supportAdmin.request
    .patch(`/api/v1/platform-admin/leads/${leadId}/status`)
    .set(auth(supportAdmin.token))
    .send({ status: "CONTACTED", reason: "Support mutation negative test" });
  assert.equal(supportMutation.status, 403, JSON.stringify(supportMutation.body));

  const progressed = await superAdmin.request
    .patch(`/api/v1/platform-admin/leads/${leadId}/status`)
    .set(auth(superAdmin.token))
    .send({ status: "CONTACTED", reason: "Sales team contacted the enquiry" });
  assert.equal(progressed.status, 200, JSON.stringify(progressed.body));
  assert.equal(progressed.body.data.status, "CONTACTED");

  const contacted = await superAdmin.request
    .get(`/api/v1/platform-admin/leads?search=${encodeURIComponent(leadMobile)}&status=CONTACTED`)
    .set(auth(superAdmin.token));
  assert.equal(contacted.status, 200, JSON.stringify(contacted.body));
  assert.equal(contacted.body.data.rows.some((row: { id: string }) => row.id === leadId), true);
  assert.ok(contacted.body.data.summary.CONTACTED >= 1);

  const audit = await prisma.platformAdminAuditLog.findFirst({
    where: { platformAdminId: superAdmin.admin.id, entityType: "public_lead", entityId: leadId, action: "PUBLIC_LEAD_STATUS_CHANGED" },
    orderBy: { createdAt: "desc" }
  });
  assert.ok(audit, "lead status changes must be auditable");
});
