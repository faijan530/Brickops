import test from "node:test";
import assert from "node:assert/strict";
import { signAccessToken, verifyAccessToken } from "../../src/modules/auth/utils/jwt";

test("jwt sign and verify access token", () => {
  const token = signAccessToken({
    sub: "user-id",
    tenantId: "tenant-id",
    roleId: "role-id",
    roleName: "Owner",
    sessionId: "session-id"
  });

  const payload = verifyAccessToken(token);
  assert.equal(payload.sub, "user-id");
  assert.equal(payload.tenantId, "tenant-id");
  assert.equal(payload.roleName, "Owner");
});