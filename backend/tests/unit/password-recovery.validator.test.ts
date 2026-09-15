import test from "node:test";
import assert from "node:assert/strict";
import { forgotPasswordSchema, resetPasswordSchema } from "../../src/modules/auth/validator/auth.validator";

const envelope = (body: Record<string, unknown>) => ({ body, params: {}, query: {} });

test("password recovery validator accepts a registered-style Indian mobile request", () => {
  const parsed = forgotPasswordSchema.safeParse(envelope({ mobile: "9876543210" }));
  assert.equal(parsed.success, true);
});

test("password recovery validator rejects invalid mobile values", () => {
  assert.equal(forgotPasswordSchema.safeParse(envelope({ mobile: "12345" })).success, false);
  assert.equal(forgotPasswordSchema.safeParse(envelope({ mobile: "owner@example.com" })).success, false);
});

test("password reset validator requires a valid code and 8-128 character password", () => {
  assert.equal(resetPasswordSchema.safeParse(envelope({ mobile: "9876543210", code: "ABCD-2345", newPassword: "NewPass@123" })).success, true);
  assert.equal(resetPasswordSchema.safeParse(envelope({ mobile: "9876543210", code: "bad code", newPassword: "NewPass@123" })).success, false);
  assert.equal(resetPasswordSchema.safeParse(envelope({ mobile: "9876543210", code: "ABCD-2345", newPassword: "short" })).success, false);
  assert.equal(resetPasswordSchema.safeParse(envelope({ mobile: "9876543210", code: "ABCD-2345", newPassword: "x".repeat(129) })).success, false);
});
