import test from "node:test";
import assert from "node:assert/strict";
import { decryptMfaSecret, encryptMfaSecret, verifyTotp } from "../../src/modules/platform-admin-auth/utils/platform-admin-mfa";

test("unit: platform MFA verifies standards-derived 6-digit TOTP and rejects wrong code", () => {
  const rfc6238Sha1Secret = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ";
  assert.equal(verifyTotp(rfc6238Sha1Secret, "287082", 59_000), true);
  assert.equal(verifyTotp(rfc6238Sha1Secret, "000000", 59_000), false);
});

test("unit: platform MFA secret encryption is authenticated and round-trips without storing plaintext", () => {
  process.env.PLATFORM_ADMIN_MFA_ENCRYPTION_KEY = "p2a02-test-only-mfa-encryption-key-123456789";
  const secret = "JBSWY3DPEHPK3PXP";
  const encrypted = encryptMfaSecret(secret);
  assert.notEqual(encrypted, secret);
  assert.equal(encrypted.split(".").length, 3);
  assert.equal(decryptMfaSecret(encrypted), secret);
});
