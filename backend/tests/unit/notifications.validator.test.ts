import assert from "node:assert/strict";
import test from "node:test";
import {
  disableNotificationDeviceSchema,
  listNotificationsSchema,
  notificationIdSchema,
  registerNotificationDeviceSchema,
  updateNotificationPreferenceSchema
} from "../../src/modules/notifications/validator/notifications.validator";

test("notification list validator bounds status and pagination", () => {
  assert.equal(listNotificationsSchema.safeParse({
    body: {}, params: {}, query: { status: "unread", page: "2", pageSize: "50" }
  }).success, true);

  assert.equal(listNotificationsSchema.safeParse({
    body: {}, params: {}, query: { status: "unknown" }
  }).success, false);

  assert.equal(listNotificationsSchema.safeParse({
    body: {}, params: {}, query: { pageSize: "51" }
  }).success, false);
});

test("notification id validator rejects malformed UUID before repository SQL", () => {
  assert.equal(notificationIdSchema.safeParse({
    body: {}, params: { id: "not-a-uuid" }, query: {}
  }).success, false);

  assert.equal(notificationIdSchema.safeParse({
    body: {}, params: { id: "11111111-1111-4111-8111-111111111111" }, query: {}
  }).success, true);
});

test("notification preference validator accepts only supported categories and priorities", () => {
  assert.equal(updateNotificationPreferenceSchema.safeParse({
    body: { inAppEnabled: false, minimumPriority: "HIGH" },
    params: { category: "FINANCE" },
    query: {}
  }).success, true);

  assert.equal(updateNotificationPreferenceSchema.safeParse({
    body: { minimumPriority: "INVALID" },
    params: { category: "FINANCE" },
    query: {}
  }).success, false);

  assert.equal(updateNotificationPreferenceSchema.safeParse({
    body: { pushEnabled: true },
    params: { category: "UNKNOWN" },
    query: {}
  }).success, false);
});

test("notification device validator bounds provider/platform/token and disable body", () => {
  assert.equal(registerNotificationDeviceSchema.safeParse({
    body: { platform: "ANDROID", provider: "EXPO", token: "ExpoPushToken[test]" },
    params: {}, query: {}
  }).success, true);

  assert.equal(registerNotificationDeviceSchema.safeParse({
    body: { platform: "DESKTOP", provider: "EXPO", token: "x" },
    params: {}, query: {}
  }).success, false);

  assert.equal(disableNotificationDeviceSchema.safeParse({
    body: { token: "" }, params: {}, query: {}
  }).success, false);
});
