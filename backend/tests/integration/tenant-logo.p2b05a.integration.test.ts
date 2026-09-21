import assert from "node:assert/strict";
import test from "node:test";
import { randomUUID } from "node:crypto";
import { deflateSync } from "node:zlib";
import { prisma } from "../../src/core/prisma/client";
import { signAccessToken } from "../../src/modules/auth/utils/jwt";
import { MAX_TENANT_LOGO_BYTES } from "../../src/modules/tenant/service/tenant-logo.policy";
import { randomMobile, registerTenant } from "../helpers/vendor-test.utils";

function crc32(bytes: Buffer) {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Buffer) {
  const typeBytes = Buffer.from(type, "ascii");
  const output = Buffer.alloc(12 + data.length);
  output.writeUInt32BE(data.length, 0);
  typeBytes.copy(output, 4);
  data.copy(output, 8);
  output.writeUInt32BE(crc32(Buffer.concat([typeBytes, data])), 8 + data.length);
  return output;
}

function logoPng(red: number, green: number, blue: number, width = 32, height = 32) {
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;

  const rowLength = 1 + width * 4;
  const pixels = Buffer.alloc(rowLength * height);
  for (let row = 0; row < height; row += 1) {
    pixels[row * rowLength] = 0;
    for (let column = 0; column < width; column += 1) {
      const offset = row * rowLength + 1 + column * 4;
      pixels[offset] = red;
      pixels[offset + 1] = green;
      pixels[offset + 2] = blue;
      pixels[offset + 3] = 255;
    }
  }

  return Buffer.concat([
    signature,
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", deflateSync(pixels)),
    pngChunk("IEND", Buffer.alloc(0))
  ]);
}

test("integration: A03 tenant logo upload/replacement/delete is isolated and safe", async () => {
  const owner = await registerTenant();
  const otherTenant = await registerTenant();
  const firstLogo = logoPng(194, 65, 12);
  const secondLogo = logoPng(15, 118, 110);

  const initialProfile = await owner.request
    .get("/api/v1/tenants/me/profile")
    .set("Authorization", `Bearer ${owner.token}`);
  assert.equal(initialProfile.status, 200);
  assert.deepEqual(initialProfile.body.data.logo, { available: false, url: null });

  const upload = await owner.request
    .post("/api/v1/tenants/me/logo")
    .set("Authorization", `Bearer ${owner.token}`)
    .send({ mimeType: "image/png", dataBase64: firstLogo.toString("base64") });
  assert.equal(upload.status, 200, JSON.stringify(upload.body));
  assert.equal(upload.body.data.available, true);
  assert.equal(upload.body.data.url, "/api/v1/tenants/me/logo");
  assert.equal(upload.body.data.mimeType, "image/png");
  assert.equal(upload.body.data.width, 32);
  assert.equal(upload.body.data.height, 32);

  const tenantAfterFirst = await prisma.tenant.findUniqueOrThrow({
    where: { id: owner.tenantId },
    select: { logoStorageKey: true }
  });
  assert.ok(tenantAfterFirst.logoStorageKey);
  assert.match(tenantAfterFirst.logoStorageKey, /^tenant-logo\/[0-9a-f-]{36}$/i);
  const firstKey = tenantAfterFirst.logoStorageKey;
  assert.equal(await prisma.tenantLogoAsset.count({ where: { tenantId: owner.tenantId, storageKey: firstKey } }), 1);

  const profileWithLogo = await owner.request
    .get("/api/v1/tenants/me/profile")
    .set("Authorization", `Bearer ${owner.token}`);
  assert.deepEqual(profileWithLogo.body.data.logo, {
    available: true,
    url: "/api/v1/tenants/me/logo"
  });
  assert.equal("logoStorageKey" in profileWithLogo.body.data, false);

  const legacyTenantView = await owner.request
    .get("/api/v1/tenants/me")
    .set("Authorization", `Bearer ${owner.token}`);
  assert.equal(legacyTenantView.status, 200);
  assert.equal("logoStorageKey" in legacyTenantView.body.data, false);

  const download = await owner.request
    .get("/api/v1/tenants/me/logo")
    .set("Authorization", `Bearer ${owner.token}`);
  assert.equal(download.status, 200);
  assert.match(String(download.headers["content-type"]), /^image\/png/);
  assert.ok(Buffer.isBuffer(download.body));
  assert.ok(download.body.equals(firstLogo));

  const managerRole = await prisma.role.findFirstOrThrow({
    where: { tenantId: owner.tenantId, name: "Manager" }
  });
  const manager = await prisma.user.create({
    data: {
      tenantId: owner.tenantId,
      fullName: "A03 Manager",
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
      refreshTokenId: `a03-manager-${randomUUID()}`,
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

  const managerGet = await owner.request
    .get("/api/v1/tenants/me/logo")
    .set("Authorization", `Bearer ${managerToken}`);
  assert.equal(managerGet.status, 200);

  const managerUpload = await owner.request
    .post("/api/v1/tenants/me/logo")
    .set("Authorization", `Bearer ${managerToken}`)
    .send({ mimeType: "image/png", dataBase64: secondLogo.toString("base64") });
  assert.equal(managerUpload.status, 403);

  const managerDelete = await owner.request
    .delete("/api/v1/tenants/me/logo")
    .set("Authorization", `Bearer ${managerToken}`);
  assert.equal(managerDelete.status, 403);

  // A different tenant never resolves another tenant's storage key/object.
  const crossTenantGet = await otherTenant.request
    .get("/api/v1/tenants/me/logo")
    .set("Authorization", `Bearer ${otherTenant.token}`);
  assert.equal(crossTenantGet.status, 404);

  const spoofUpload = await otherTenant.request
    .post("/api/v1/tenants/me/logo")
    .set("Authorization", `Bearer ${otherTenant.token}`)
    .send({
      tenantId: owner.tenantId,
      mimeType: "image/png",
      dataBase64: secondLogo.toString("base64")
    });
  assert.equal(spoofUpload.status, 422);

  const invalidType = await owner.request
    .post("/api/v1/tenants/me/logo")
    .set("Authorization", `Bearer ${owner.token}`)
    .send({ mimeType: "image/svg+xml", dataBase64: firstLogo.toString("base64") });
  assert.equal(invalidType.status, 422);

  const corrupt = Buffer.from(firstLogo);
  corrupt[corrupt.length - 1] ^= 0x01;
  const corruptUpload = await owner.request
    .post("/api/v1/tenants/me/logo")
    .set("Authorization", `Bearer ${owner.token}`)
    .send({ mimeType: "image/png", dataBase64: corrupt.toString("base64") });
  assert.equal(corruptUpload.status, 422);

  const oversized = Buffer.alloc(MAX_TENANT_LOGO_BYTES + 1, 1);
  const oversizedUpload = await owner.request
    .post("/api/v1/tenants/me/logo")
    .set("Authorization", `Bearer ${owner.token}`)
    .send({ mimeType: "image/png", dataBase64: oversized.toString("base64") });
  assert.equal(oversizedUpload.status, 422);

  const replacement = await owner.request
    .post("/api/v1/tenants/me/logo")
    .set("Authorization", `Bearer ${owner.token}`)
    .send({ mimeType: "image/png", dataBase64: secondLogo.toString("base64") });
  assert.equal(replacement.status, 200);

  const tenantAfterReplacement = await prisma.tenant.findUniqueOrThrow({
    where: { id: owner.tenantId },
    select: { logoStorageKey: true }
  });
  assert.ok(tenantAfterReplacement.logoStorageKey);
  assert.notEqual(tenantAfterReplacement.logoStorageKey, firstKey);
  const secondKey = tenantAfterReplacement.logoStorageKey;
  assert.equal(await prisma.tenantLogoAsset.count({ where: { tenantId: owner.tenantId, storageKey: firstKey } }), 0);
  assert.equal(await prisma.tenantLogoAsset.count({ where: { tenantId: owner.tenantId, storageKey: secondKey } }), 1);

  const replacementDownload = await owner.request
    .get("/api/v1/tenants/me/logo")
    .set("Authorization", `Bearer ${owner.token}`);
  assert.equal(replacementDownload.status, 200);
  assert.ok(replacementDownload.body.equals(secondLogo));

  // Missing storage object must degrade to a clean no-logo profile state
  // instead of breaking tenant/profile reads.
  await prisma.tenantLogoAsset.deleteMany({
    where: { tenantId: owner.tenantId, storageKey: secondKey }
  });
  const profileWithMissingObject = await owner.request
    .get("/api/v1/tenants/me/profile")
    .set("Authorization", `Bearer ${owner.token}`);
  assert.equal(profileWithMissingObject.status, 200);
  assert.deepEqual(profileWithMissingObject.body.data.logo, {
    available: false,
    url: null
  });

  const missingObjectGet = await owner.request
    .get("/api/v1/tenants/me/logo")
    .set("Authorization", `Bearer ${owner.token}`);
  assert.equal(missingObjectGet.status, 404);

  const remove = await owner.request
    .delete("/api/v1/tenants/me/logo")
    .set("Authorization", `Bearer ${owner.token}`);
  assert.equal(remove.status, 200);
  assert.equal(remove.body.data.removed, true);

  const tenantAfterDelete = await prisma.tenant.findUniqueOrThrow({
    where: { id: owner.tenantId },
    select: { logoStorageKey: true }
  });
  assert.equal(tenantAfterDelete.logoStorageKey, null);
  assert.equal(await prisma.tenantLogoAsset.count({ where: { tenantId: owner.tenantId, storageKey: secondKey } }), 0);

  const afterDeleteGet = await owner.request
    .get("/api/v1/tenants/me/logo")
    .set("Authorization", `Bearer ${owner.token}`);
  assert.equal(afterDeleteGet.status, 404);

  const deleteAgain = await owner.request
    .delete("/api/v1/tenants/me/logo")
    .set("Authorization", `Bearer ${owner.token}`);
  assert.equal(deleteAgain.status, 200);
  assert.equal(deleteAgain.body.data.removed, false);
});
