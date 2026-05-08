import test from "node:test";
import assert from "node:assert/strict";
import { hashPassword, comparePassword } from "../../src/modules/auth/utils/password";

test("password hash and compare", async () => {
  const raw = "Password@123";
  const hashed = await hashPassword(raw);

  assert.notEqual(raw, hashed);
  assert.equal(await comparePassword(raw, hashed), true);
  assert.equal(await comparePassword("wrong", hashed), false);
});