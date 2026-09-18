import assert from "node:assert/strict";
import test from "node:test";
import { prisma } from "../../src/core/prisma/client";
import { registerTenant } from "../helpers/vendor-test.utils";

const PASSWORD = "Password@123";

async function login(owner: Awaited<ReturnType<typeof registerTenant>>, userAgent: string) {
  const response = await owner.request
    .post("/api/v1/auth/login")
    .set("User-Agent", userAgent)
    .send({ identifier: owner.mobile, password: PASSWORD });

  assert.equal(response.status, 200, JSON.stringify(response.body));
  return {
    accessToken: response.body.data.accessToken as string,
    refreshToken: response.body.data.refreshToken as string,
    sessionId: response.body.data.sessionId as string
  };
}

test("integration: A01 own-session visibility, revocation, BOLA and inactive-user safety", async () => {
  const owner = await registerTenant();
  const otherTenant = await registerTenant();

  const sessionB = await login(owner, "BrickOps-A01-Android");
  const sessionC = await login(owner, "BrickOps-A01-Chrome");

  const list = await owner.request
    .get("/api/v1/auth/sessions")
    .set("Authorization", `Bearer ${sessionC.accessToken}`);

  assert.equal(list.status, 200);
  assert.ok(Array.isArray(list.body.data));
  const current = list.body.data.find((row: any) => row.id === sessionC.sessionId);
  assert.ok(current);
  assert.equal(current.currentSession, true);
  assert.equal(current.deviceSummary, "Other", "test user-agent should be reduced to a safe summary");
  assert.equal("ipAddress" in current, false, "session list must not expose raw IP addresses");

  const crossTenantBola = await otherTenant.request
    .post(`/api/v1/auth/sessions/${sessionC.sessionId}/revoke`)
    .set("Authorization", `Bearer ${otherTenant.token}`)
    .send({});

  assert.equal(crossTenantBola.status, 404);
  assert.equal(crossTenantBola.body.error.code, "AUTH_SESSION_NOT_FOUND");

  // Logout must ignore a body-supplied guessed session id and revoke only the
  // authenticated caller's current session.
  const foreignLogoutAttempt = await otherTenant.request
    .post("/api/v1/auth/logout")
    .set("Authorization", `Bearer ${otherTenant.token}`)
    .send({ sessionId: sessionC.sessionId });

  assert.equal(foreignLogoutAttempt.status, 200);

  const ownerStillActive = await owner.request
    .get("/api/v1/auth/sessions")
    .set("Authorization", `Bearer ${sessionC.accessToken}`);
  assert.equal(ownerStillActive.status, 200);
  assert.ok(ownerStillActive.body.data.some((row: any) => row.id === sessionC.sessionId && row.status === "ACTIVE"));

  const revokeB = await owner.request
    .post(`/api/v1/auth/sessions/${sessionB.sessionId}/revoke`)
    .set("Authorization", `Bearer ${sessionC.accessToken}`)
    .send({});

  assert.equal(revokeB.status, 200);
  assert.equal(revokeB.body.data.revoked, true);
  assert.equal(revokeB.body.data.alreadyInactive, false);
  assert.equal(revokeB.body.data.currentSession, false);

  const revokeBAgain = await owner.request
    .post(`/api/v1/auth/sessions/${sessionB.sessionId}/revoke`)
    .set("Authorization", `Bearer ${sessionC.accessToken}`)
    .send({});

  assert.equal(revokeBAgain.status, 200);
  assert.equal(revokeBAgain.body.data.alreadyInactive, true, "revoke must be idempotent");

  const revokedRefresh = await owner.request
    .post("/api/v1/auth/refresh")
    .send({ refreshToken: sessionB.refreshToken });

  assert.equal(revokedRefresh.status, 401);
  assert.equal(revokedRefresh.body.error.code, "AUTH_REFRESH_INVALID");

  const revokeOthers = await owner.request
    .post("/api/v1/auth/sessions/revoke-others")
    .set("Authorization", `Bearer ${sessionC.accessToken}`)
    .send({});

  assert.equal(revokeOthers.status, 200);
  assert.ok(Number(revokeOthers.body.data.revokedCount) >= 1);
  assert.equal(revokeOthers.body.data.currentSessionId, sessionC.sessionId);

  const afterOthers = await owner.request
    .get("/api/v1/auth/sessions")
    .set("Authorization", `Bearer ${sessionC.accessToken}`);

  assert.equal(afterOthers.status, 200);
  const activeRows = afterOthers.body.data.filter((row: any) => row.status === "ACTIVE");
  assert.equal(activeRows.length, 1);
  assert.equal(activeRows[0].id, sessionC.sessionId);
  assert.equal(activeRows[0].currentSession, true);

  // Refresh and revoke may race, but once revoke completes no access token minted
  // from that session is usable because JWT middleware re-checks DB session state.
  const [refreshRace, revokeCurrentRace] = await Promise.all([
    owner.request
      .post("/api/v1/auth/refresh")
      .send({ refreshToken: sessionC.refreshToken }),
    owner.request
      .post(`/api/v1/auth/sessions/${sessionC.sessionId}/revoke`)
      .set("Authorization", `Bearer ${sessionC.accessToken}`)
      .send({})
  ]);

  assert.equal(revokeCurrentRace.status, 200);
  assert.ok([200, 401].includes(refreshRace.status));

  if (refreshRace.status === 200) {
    const racedAccessToken = refreshRace.body.data.accessToken as string;
    const afterRace = await owner.request
      .get("/api/v1/auth/sessions")
      .set("Authorization", `Bearer ${racedAccessToken}`);
    assert.equal(afterRace.status, 401, "a token returned during refresh/revoke race must be unusable after revocation");
  }

  const sessionsBeforeInactiveLogin = await prisma.session.count({
    where: { tenantId: owner.tenantId, userId: owner.userId }
  });

  await prisma.user.update({
    where: { id: owner.userId },
    data: { status: "INACTIVE" }
  });

  const inactiveLogin = await owner.request
    .post("/api/v1/auth/login")
    .send({ identifier: owner.mobile, password: PASSWORD });

  assert.equal(inactiveLogin.status, 401);
  assert.equal(inactiveLogin.body.error.code, "AUTH_INVALID");

  const sessionsAfterInactiveLogin = await prisma.session.count({
    where: { tenantId: owner.tenantId, userId: owner.userId }
  });
  assert.equal(
    sessionsAfterInactiveLogin,
    sessionsBeforeInactiveLogin,
    "inactive login must not create a new session"
  );
});
