import assert from "node:assert/strict";
import test from "node:test";
import {
  DisabledNotificationProvider,
  NotificationProviderError,
  maskNotificationDestination
} from "../../src/modules/notifications/provider/notification-delivery.provider";
import { ExpoNotificationDeliveryProvider } from "../../src/modules/notifications/provider/expo-notification-delivery.provider";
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


test("Expo provider treats mixed ticket results as logical success when one device accepts", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response(JSON.stringify({
    data: [
      { status: "ok", id: "ticket-ok" },
      { status: "error", message: "rate limited", details: { error: "MessageRateExceeded" } }
    ]
  }), {
    status: 200,
    headers: { "Content-Type": "application/json" }
  });

  try {
    const provider = new ExpoNotificationDeliveryProvider();
    const result = await provider.send({
      deliveryId: "delivery",
      tenantId: "tenant",
      userId: "user",
      notificationId: "notification",
      title: "Title",
      message: "Message",
      category: "SYSTEM",
      priority: "HIGH",
      destinations: [
        "ExpoPushToken[device-one]",
        "ExpoPushToken[device-two]"
      ]
    });

    assert.equal(result.providerMessageId, "ticket-ok");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("Expo provider does not retry already-accepted devices after a later chunk transport failure", async () => {
  const originalFetch = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async () => {
    calls += 1;
    if (calls === 1) {
      return new Response(JSON.stringify({
        data: Array.from({ length: 100 }, (_, index) => ({
          status: "ok",
          id: `ticket-${index}`
        }))
      }), {
        status: 200,
        headers: { "Content-Type": "application/json" }
      });
    }
    throw new Error("simulated second-chunk network failure");
  };

  try {
    const provider = new ExpoNotificationDeliveryProvider();
    const result = await provider.send({
      deliveryId: "delivery",
      tenantId: "tenant",
      userId: "user",
      notificationId: "notification",
      title: "Title",
      message: "Message",
      category: "SYSTEM",
      priority: "HIGH",
      destinations: Array.from({ length: 101 }, (_, index) => `ExpoPushToken[device-${index}]`)
    });

    assert.equal(result.providerMessageId, "ticket-0");
    assert.equal(calls, 2);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
