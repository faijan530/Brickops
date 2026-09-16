import test from "node:test";
import assert from "node:assert/strict";
import { Prisma } from "@prisma/client";
import { config } from "../../src/core/config";
import { prisma } from "../../src/core/prisma/client";
import { createPlatformAdminSession, configurePlatformTestSecrets } from "../helpers/platform-admin-test.utils";
import { registerTenant } from "../helpers/vendor-test.utils";

configurePlatformTestSecrets();
config.PASSWORD_RECOVERY_HMAC_SECRET = "p2ae12-test-only-password-recovery-hmac-secret-123456789";

const auth = (token: string) => ({ Authorization: `Bearer ${token}` });

test("P2A-E12: a fresh request retires an expired issued recovery flow", async () => {
  const account = await registerTenant();
  const admin = await createPlatformAdminSession("SUPER_ADMIN");

  assert.equal((await account.request.post("/api/v1/auth/forgot-password").send({ mobile: account.mobile })).status, 200);

  const queue = await admin.request
    .get("/api/v1/platform-admin/password-recovery-requests?page=1&pageSize=100&status=PENDING")
    .set(auth(admin.token));
  assert.equal(queue.status, 200, JSON.stringify(queue.body));
  const first = queue.body.data.rows.find((row: { mobile: string }) => row.mobile === account.mobile);
  assert.ok(first);

  const verified = await admin.request
    .post(`/api/v1/platform-admin/password-recovery-requests/${first.id}/verify`)
    .set(auth(admin.token))
    .send({ verificationConfirmed: true, verificationNote: "Verified for stale-flow test" });
  assert.equal(verified.status, 200, JSON.stringify(verified.body));

  const generated = await admin.request
    .post(`/api/v1/platform-admin/password-recovery-requests/${first.id}/generate-code`)
    .set(auth(admin.token))
    .send({ expiryHours: 24 });
  assert.equal(generated.status, 200, JSON.stringify(generated.body));
  const challengeId = generated.body.data.challengeId as string;

  await prisma.$executeRaw(Prisma.sql`
    UPDATE "PasswordRecoveryChallenge"
    SET "expiresAt" = NOW() - INTERVAL '1 minute', "updatedAt" = NOW()
    WHERE "id" = ${challengeId}::uuid
  `);

  const requestedAgain = await account.request.post("/api/v1/auth/forgot-password").send({ mobile: account.mobile });
  assert.equal(requestedAgain.status, 200, JSON.stringify(requestedAgain.body));

  const previous = await prisma.$queryRaw<Array<{ status: string }>>(Prisma.sql`
    SELECT "status"::text AS status
    FROM "PasswordRecoveryRequest"
    WHERE "id" = ${first.id}::uuid
  `);
  assert.equal(previous[0]?.status, "EXPIRED");

  const refreshedQueue = await admin.request
    .get("/api/v1/platform-admin/password-recovery-requests?page=1&pageSize=100&status=PENDING")
    .set(auth(admin.token));
  assert.equal(refreshedQueue.status, 200, JSON.stringify(refreshedQueue.body));
  const fresh = refreshedQueue.body.data.rows.find((row: { mobile: string }) => row.mobile === account.mobile);
  assert.ok(fresh);
  assert.notEqual(fresh.id, first.id);

  const open = await prisma.$queryRaw<Array<{ count: bigint }>>(Prisma.sql`
    SELECT COUNT(*)::bigint AS count
    FROM "PasswordRecoveryRequest"
    WHERE "userId" = ${account.userId}::uuid
      AND "status" IN ('PENDING'::"PasswordRecoveryRequestStatus", 'VERIFIED'::"PasswordRecoveryRequestStatus", 'CODE_ISSUED'::"PasswordRecoveryRequestStatus")
  `);
  assert.equal(Number(open[0]?.count ?? 0), 1);
});
