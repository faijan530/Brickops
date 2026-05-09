import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import supertest from "supertest";
import { errorHandler } from "../../src/core/middleware/error-handler";
import { AppError } from "../../src/core/exceptions/app-error";

test("integration: global error middleware returns standardized error shape", async () => {
  const app = express();

  app.get("/boom", () => {
    throw new AppError("Forbidden area", 403, "AUTH_FORBIDDEN", {
      userMessage: "You do not have permission to perform this action."
    });
  });

  app.use(errorHandler);

  const res = await supertest(app).get("/boom");

  assert.equal(res.status, 403);
  assert.equal(res.body.success, false);
  assert.equal(res.body.error.code, "AUTH_FORBIDDEN");
  assert.equal(res.body.error.statusCode, 403);
  assert.equal(res.body.error.userMessage, "You do not have permission to perform this action.");
  assert.equal(res.body.errorCode, "AUTH_FORBIDDEN");
  assert.equal(res.body.message, "You do not have permission to perform this action.");
});
