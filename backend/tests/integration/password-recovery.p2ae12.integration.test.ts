import test from "node:test";
import assert from "node:assert/strict";
import { Prisma } from "@prisma/client";
import { config } from "../../src/core/config";
import { prisma } from "../../src/core/prisma/client";
import { createPlatformAdminSession, configurePlatformTestSecrets } from "../helpers/platform-admin-test.utils";
import { randomMobile, registerTenant } from "../helpers/vendor-test.utils";

configurePlatformTestSecrets();
config.PASSWORD_RECOVERY_HMAC_SECRET = "p2ae12-test-only-password-recovery-hmac-secret-123456789";

const auth = (token: string) => ({ Authorization: `Bearer ${token}` });

async function findPendingRequest(admin: Awaited<ReturnType<typeof createPlatformAdminSession>>, mobile: string) {
  const queue = await admin.request
    .get("/api/v1/platform-admin/password-recovery-requests?page=1&pageSize=100&status=PENDING")
    .set(auth(admin.token));
  assert.equal(queue.status, 200, JSON.stringify(queue.body));
  const recovery = queue.body.data.rows.find((row: { mobile: string }) => row.mobile === mobile);
  assert.ok(recovery, `recovery request for ${mobile} must appear in the platform queue`);
  return recovery as { id: string };
}

async function verifyAndGenerate(admin: Awaited<ReturnType<typeof createPlatformAdminSession>>, requestId: string) {
  const verified = await admin.request
    .post(`/api/v1/platform-admin/password-recovery-requests/${requestId}/verify`)
    .set(auth(admin.token))
    .send({ verificationConfirmed: true, verificationNote: "Verified using approved support procedure" });
  assert.equal(verified.status, 200, JSON.stringify(verified.body));
  assert.equal(verified.body.data.status, "VERIFIED");

  const generated = await admin.request
    .post(`/api/v1/platform-admin/password-recovery-requests/${requestId}/generate-code`)
    .set(auth(admin.token))
    .send({ expiryHours: 24 });
  assert.equal(generated.status, 200, JSON.stringify(generated.body));
  assert.match(generated.body.data.temporaryRecoveryCode, /^[A-Z2-9]{4}-[A-Z2-9]{4}$/);
  assert.match(generated.body.data.challengeId, /^[0-9a-f-]{36}$/i);
  return generated.body.data as { temporaryRecoveryCode: string; challengeId: string; expiresAt: string };
}

test("P2A-E12 password recovery: production recovery lifecycle is enumeration-safe, serialized and single-use", async () => {
  const account = await registerTenant();
  const oldPassword = "Password@123";
  const newPassword = "NewPassword@456";

  const secondLogin = await account.request.post("/api/v1/auth/login").send({ identifier: account.mobile, password: oldPassword });
  assert.equal(secondLogin.status, 200, JSON.stringify(secondLogin.body));
  const oldRefreshToken = secondLogin.body.data.refreshToken as string;

  const knownRequest = await account.request.post("/api/v1/auth/forgot-password").send({ mobile: account.mobile });
  const unknownRequest = await account.request.post("/api/v1/auth/forgot-password").send({ mobile: randomMobile() });
  assert.equal(knownRequest.status, 200, JSON.stringify(knownRequest.body));
  assert.equal(unknownRequest.status, 200, JSON.stringify(unknownRequest.body));
  assert.equal(knownRequest.body.message, unknownRequest.body.message, "known and unknown mobiles must receive identical public semantics");

  const parallel = await Promise.all(
    Array.from({ length: 4 }, () => account.request.post("/api/v1/auth/forgot-password").send({ mobile: account.mobile }))
  );
  assert.ok(parallel.every((response) => response.status === 200), "parallel duplicate recovery requests must remain successful and neutral");
  const openRequests = await prisma.$queryRaw<Array<{ count: bigint }>>(Prisma.sql`
    SELECT COUNT(*)::bigint AS count
    FROM "PasswordRecoveryRequest"
    WHERE "userId" = ${account.userId}::uuid
      AND "status" IN ('PENDING'::"PasswordRecoveryRequestStatus", 'VERIFIED'::"PasswordRecoveryRequestStatus", 'CODE_ISSUED'::"PasswordRecoveryRequestStatus")
  `);
  assert.equal(Number(openRequests[0]?.count ?? 0), 1, "parallel requests must resolve to exactly one open recovery flow");

  const admin = await createPlatformAdminSession("SUPER_ADMIN");
  const recovery = await findPendingRequest(admin, account.mobile);
  const firstGenerated = await verifyAndGenerate(admin, recovery.id);

  const regenerated = await admin.request
    .post(`/api/v1/platform-admin/password-recovery-requests/${recovery.id}/generate-code`)
    .set(auth(admin.token))
    .send({ expiryHours: 24 });
  assert.equal(regenerated.status, 200, JSON.stringify(regenerated.body));
  const recoveryCode = regenerated.body.data.temporaryRecoveryCode as string;
  const challengeId = regenerated.body.data.challengeId as string;
  assert.notEqual(recoveryCode, firstGenerated.temporaryRecoveryCode, "regeneration must produce a fresh recovery code");
  assert.notEqual(challengeId, firstGenerated.challengeId, "regeneration must create a fresh challenge");

  const activeChallenges = await prisma.$queryRaw<Array<{ count: bigint }>>(Prisma.sql`
    SELECT COUNT(*)::bigint AS count FROM "PasswordRecoveryChallenge"
    WHERE "userId" = ${account.userId}::uuid AND "consumedAt" IS NULL AND "supersededAt" IS NULL
  `);
  assert.equal(Number(activeChallenges[0]?.count ?? 0), 1, "only the newest challenge may remain active");

  const staleCode = await account.request.post("/api/v1/auth/reset-password").send({
    mobile: account.mobile,
    code: firstGenerated.temporaryRecoveryCode,
    newPassword
  });
  assert.equal(staleCode.status, 400, JSON.stringify(staleCode.body));
  assert.equal(staleCode.body.errorCode, "INVALID_OR_EXPIRED_RECOVERY_CODE");

  const stored = await prisma.$queryRaw<Array<{ codeDigest: string; attemptCount: number; maxAttempts: number }>>(Prisma.sql`
    SELECT "codeDigest", "attemptCount", "maxAttempts"
    FROM "PasswordRecoveryChallenge"
    WHERE "id" = ${challengeId}::uuid
    LIMIT 1
  `);
  assert.equal(stored.length, 1);
  assert.equal(stored[0].codeDigest.length, 64);
  assert.notEqual(stored[0].codeDigest, recoveryCode, "plaintext recovery code must never be stored");
  assert.equal(stored[0].attemptCount, 0);
  assert.equal(stored[0].maxAttempts, 5);

  const shared = await admin.request
    .post(`/api/v1/platform-admin/password-recovery-requests/${recovery.id}/record-share`)
    .set(auth(admin.token))
    .send({ channel: "MANUAL_SMS", challengeId });
  assert.equal(shared.status, 200, JSON.stringify(shared.body));
  assert.ok(shared.body.data.challengeSharedAt);

  const wrong = await account.request.post("/api/v1/auth/reset-password").send({ mobile: account.mobile, code: "1111-1111", newPassword });
  assert.equal(wrong.status, 400, JSON.stringify(wrong.body));
  assert.equal(wrong.body.errorCode, "INVALID_OR_EXPIRED_RECOVERY_CODE");

  const reset = await account.request.post("/api/v1/auth/reset-password").send({ mobile: account.mobile, code: recoveryCode, newPassword });
  assert.equal(reset.status, 200, JSON.stringify(reset.body));
  assert.equal(await prisma.session.count({ where: { userId: account.userId, status: "ACTIVE" } }), 0, "password reset must revoke every active session");

  assert.equal((await account.request.get("/api/v1/tenants/me").set(auth(account.token))).status, 401);
  assert.equal((await account.request.post("/api/v1/auth/refresh").send({ refreshToken: oldRefreshToken })).status, 401);
  assert.equal((await account.request.post("/api/v1/auth/login").send({ identifier: account.mobile, password: oldPassword })).status, 401);
  assert.equal((await account.request.post("/api/v1/auth/login").send({ identifier: account.mobile, password: newPassword })).status, 200);

  const reuse = await account.request.post("/api/v1/auth/reset-password").send({ mobile: account.mobile, code: recoveryCode, newPassword: "AnotherPassword@789" });
  assert.equal(reuse.status, 400, JSON.stringify(reuse.body));
  assert.equal(reuse.body.errorCode, "INVALID_OR_EXPIRED_RECOVERY_CODE");

  const detail = await admin.request.get(`/api/v1/platform-admin/password-recovery-requests/${recovery.id}`).set(auth(admin.token));
  assert.equal(detail.status, 200, JSON.stringify(detail.body));
  assert.equal(detail.body.data.status, "COMPLETED");

  const audit = await prisma.auditLog.findFirst({
    where: { tenantId: account.tenantId, userId: account.userId, action: "PASSWORD_RESET_COMPLETED", entityId: recovery.id },
    orderBy: { createdAt: "desc" }
  });
  assert.ok(audit, "successful password reset must be auditable");
});

test("P2A-E12 password recovery: cancelling an issued code makes it unusable", async () => {
  const account = await registerTenant();
  const admin = await createPlatformAdminSession("SUPER_ADMIN");
  assert.equal((await account.request.post("/api/v1/auth/forgot-password").send({ mobile: account.mobile })).status, 200);
  const recovery = await findPendingRequest(admin, account.mobile);
  const generated = await verifyAndGenerate(admin, recovery.id);

  const cancelled = await admin.request
    .post(`/api/v1/platform-admin/password-recovery-requests/${recovery.id}/cancel`)
    .set(auth(admin.token))
    .send({ reason: "User requested cancellation" });
  assert.equal(cancelled.status, 200, JSON.stringify(cancelled.body));
  assert.equal(cancelled.body.data.status, "CANCELLED");

  const reset = await account.request.post("/api/v1/auth/reset-password").send({
    mobile: account.mobile,
    code: generated.temporaryRecoveryCode,
    newPassword: "CancelledCode@456"
  });
  assert.equal(reset.status, 400, JSON.stringify(reset.body));
  assert.equal(reset.body.errorCode, "INVALID_OR_EXPIRED_RECOVERY_CODE");
});
