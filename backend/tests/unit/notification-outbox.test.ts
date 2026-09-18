import assert from "node:assert/strict";
import test from "node:test";
import { AppError } from "../../src/core/exceptions/app-error";
import { normalizeNotificationOutboxInput } from "../../src/modules/notifications/service/notification-outbox.service";

const base = {
  tenantId: "11111111-1111-4111-8111-111111111111",
  eventCode: "SALE_CREATED",
  aggregateType: "SALE",
  aggregateId: "22222222-2222-4222-8222-222222222222",
  dedupeKey: "SALE_CREATED:22222222-2222-4222-8222-222222222222"
};

test("notification outbox input normalizes bounded JSON-safe metadata", () => {
  const result = normalizeNotificationOutboxInput({
    ...base,
    payload: {
      plantId: "plant-reference",
      invoiceNumber: "INV-101",
      counts: [1, 2, 3],
      flags: { urgent: false }
    }
  });

  assert.equal(result.eventCode, "SALE_CREATED");
  assert.equal(result.aggregateType, "SALE");
  assert.equal(result.payloadJson.includes("INV-101"), true);
});

test("notification outbox payload rejects secrets and tenant identity keys recursively", () => {
  for (const payload of [
    { token: "secret-token" },
    { nested: { password: "secret" } },
    { metadata: { tenantId: "another-tenant" } },
    { authorization: "Bearer secret" }
  ]) {
    assert.throws(
      () => normalizeNotificationOutboxInput({ ...base, payload }),
      (error: unknown) => error instanceof AppError && error.code === "NOTIFICATION_OUTBOX_PAYLOAD_FORBIDDEN"
    );
  }
});

test("notification outbox payload rejects oversized and non-finite content", () => {
  assert.throws(
    () => normalizeNotificationOutboxInput({ ...base, payload: { blob: "x".repeat(17 * 1024) } }),
    (error: unknown) => error instanceof AppError && error.code === "NOTIFICATION_OUTBOX_PAYLOAD_TOO_LARGE"
  );

  assert.throws(
    () => normalizeNotificationOutboxInput({ ...base, payload: { value: Number.POSITIVE_INFINITY } }),
    (error: unknown) => error instanceof AppError && error.code === "NOTIFICATION_OUTBOX_PAYLOAD_INVALID"
  );
});

test("notification outbox input rejects empty, malformed or overlong identity fields", () => {
  assert.throws(
    () => normalizeNotificationOutboxInput({ ...base, tenantId: "not-a-uuid" }),
    (error: unknown) => error instanceof AppError && error.code === "NOTIFICATION_OUTBOX_INPUT_INVALID"
  );

  assert.throws(
    () => normalizeNotificationOutboxInput({ ...base, eventCode: "   " }),
    (error: unknown) => error instanceof AppError && error.code === "NOTIFICATION_OUTBOX_INPUT_INVALID"
  );

  assert.throws(
    () => normalizeNotificationOutboxInput({ ...base, dedupeKey: "d".repeat(201) }),
    (error: unknown) => error instanceof AppError && error.code === "NOTIFICATION_OUTBOX_INPUT_INVALID"
  );
});
