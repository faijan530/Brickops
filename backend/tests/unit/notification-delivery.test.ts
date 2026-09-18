import assert from "node:assert/strict";
import test from "node:test";
import {
  DisabledNotificationProvider,
  NotificationProviderError,
  maskNotificationDestination
} from "../../src/modules/notifications/provider/notification-delivery.provider";
import { notificationRetryDelayMs } from "../../src/modules/notifications/repository/notification-delivery.repository";
import { outboxRetryDelayMs } from "../../src/modules/notifications/repository/notification-outbox.repository";

test("notification delivery masks destinations without persisting full addresses", () => {
  assert.equal(maskNotificationDestination("EMAIL", "owner@example.com"), "o***@example.com");
  assert.equal(maskNotificationDestination("SMS", "+91 98765 43210"), "***3210");
  assert.equal(maskNotificationDestination("WHATSAPP", "9876543210"), "***3210");
  assert.equal(maskNotificationDestination("PUSH", "ExpoPushToken[abcdef123456]"), "***f123456]");
});

test("notification retry delays are bounded exponential backoff", () => {
  assert.equal(notificationRetryDelayMs(1), 30_000);
  assert.equal(notificationRetryDelayMs(2), 60_000);
  assert.equal(notificationRetryDelayMs(5), 480_000);
  assert.equal(notificationRetryDelayMs(100), 480_000);

  assert.equal(outboxRetryDelayMs(1), 30_000);
  assert.equal(outboxRetryDelayMs(2), 60_000);
  assert.equal(outboxRetryDelayMs(8), 60 * 60_000);
  assert.equal(outboxRetryDelayMs(100), 60 * 60_000);
});

test("disabled providers fail permanently rather than pretending delivery", async () => {
  const provider = new DisabledNotificationProvider("EMAIL", "UNCONFIGURED_EMAIL");
  assert.equal(provider.isConfigured(), false);

  await assert.rejects(
    provider.send({
      deliveryId: "delivery",
      tenantId: "tenant",
      userId: "user",
      notificationId: "notification",
      title: "Title",
      message: "Message",
      category: "SYSTEM",
      priority: "HIGH",
      destinations: ["owner@example.com"]
    }),
    (error: unknown) => error instanceof NotificationProviderError
      && error.code === "PROVIDER_NOT_CONFIGURED"
      && error.transient === false
  );
});
