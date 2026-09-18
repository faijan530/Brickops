import { describe, expect, it } from "vitest";
import { notificationStreamReconnectDelay, safeNotificationWebPath } from "./notifications";

describe("notification web safety helpers", () => {
  it("accepts internal paths and rejects external/protocol-relative paths", () => {
    expect(safeNotificationWebPath("/dashboard/sales/abc")).toBe("/dashboard/sales/abc");
    expect(safeNotificationWebPath("https://evil.example")).toBe("/dashboard/notifications");
    expect(safeNotificationWebPath("//evil.example/path")).toBe("/dashboard/notifications");
    expect(safeNotificationWebPath(null)).toBe("/dashboard/notifications");
  });

  it("uses bounded exponential reconnect delay", () => {
    expect(notificationStreamReconnectDelay(0)).toBe(1000);
    expect(notificationStreamReconnectDelay(1)).toBe(2000);
    expect(notificationStreamReconnectDelay(5)).toBe(30000);
    expect(notificationStreamReconnectDelay(50)).toBe(30000);
    expect(notificationStreamReconnectDelay(-5)).toBe(1000);
  });
});
