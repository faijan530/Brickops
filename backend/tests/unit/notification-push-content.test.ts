import assert from "node:assert/strict";
import test from "node:test";
import { pushBodyForCategory } from "../../src/modules/notifications/service/expo-push.service";

test("financial push bodies do not expose amounts or detailed financial text on lock screen", () => {
  const original = "Customer payment of ₹1,25,000 was recorded.";
  const masked = pushBodyForCategory("FINANCE", original);
  assert.equal(masked, "Open BrickOps to view this financial update.");
  assert.equal(masked.includes("1,25,000"), false);
});

test("non-financial push bodies preserve useful operational context", () => {
  assert.equal(
    pushBodyForCategory("OPERATIONS", "Damaged bricks were recorded."),
    "Damaged bricks were recorded."
  );
});
