import assert from "node:assert/strict";
import test from "node:test";
import { normalizeMinimumPriority, shouldDeliverInApp, shouldDeliverPush } from "../../src/modules/notifications/service/notification-policy";

test("notification policy defaults to NORMAL priority", () => {
  assert.equal(normalizeMinimumPriority(undefined), "NORMAL");
  assert.equal(normalizeMinimumPriority("UNKNOWN"), "NORMAL");
});

test("in-app LOW is suppressed by default and NORMAL+ is delivered", () => {
  assert.equal(shouldDeliverInApp(undefined, "LOW"), false);
  assert.equal(shouldDeliverInApp(undefined, "NORMAL"), true);
  assert.equal(shouldDeliverInApp(undefined, "HIGH"), true);
  assert.equal(shouldDeliverInApp(undefined, "URGENT"), true);
});

test("in-app LOW becomes available only after explicit LOW preference", () => {
  assert.equal(shouldDeliverInApp({ inAppEnabled: true, minimumPriority: "LOW" }, "LOW"), true);
  assert.equal(shouldDeliverInApp({ inAppEnabled: false, minimumPriority: "LOW" }, "URGENT"), false);
});

test("push is disabled by default and restricted to HIGH/URGENT", () => {
  assert.equal(shouldDeliverPush(undefined, "URGENT"), false);
  const enabled = { pushEnabled: true, minimumPriority: "NORMAL" };
  assert.equal(shouldDeliverPush(enabled, "LOW"), false);
  assert.equal(shouldDeliverPush(enabled, "NORMAL"), false);
  assert.equal(shouldDeliverPush(enabled, "HIGH"), true);
  assert.equal(shouldDeliverPush(enabled, "URGENT"), true);
});

test("push respects an explicit higher minimum priority", () => {
  const urgentOnly = { pushEnabled: true, minimumPriority: "URGENT" };
  assert.equal(shouldDeliverPush(urgentOnly, "HIGH"), false);
  assert.equal(shouldDeliverPush(urgentOnly, "URGENT"), true);
});


test("urgent in-app notifications remain mandatory even when optional preferences are disabled", () => {
  assert.equal(shouldDeliverInApp({ inAppEnabled: false, minimumPriority: "URGENT" }, "URGENT"), true);
  assert.equal(shouldDeliverInApp({ inAppEnabled: false, minimumPriority: "LOW" }, "HIGH"), false);
});
