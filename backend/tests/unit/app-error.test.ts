import test from "node:test";
import assert from "node:assert/strict";
import { AppError } from "../../src/core/exceptions/app-error";

test("unit: AppError should expose production error contract fields", () => {
  const err = new AppError("Duplicate mobile", 409, "CUSTOMER_DUPLICATE_MOBILE", {
    userMessage: "Customer mobile number already exists",
    field: "mobile"
  });

  assert.equal(err.statusCode, 409);
  assert.equal(err.code, "CUSTOMER_DUPLICATE_MOBILE");
  assert.equal(err.message, "Duplicate mobile");
  assert.equal(err.userMessage, "Customer mobile number already exists");
  assert.equal(err.field, "mobile");
  assert.equal(err.isOperational, true);
});
