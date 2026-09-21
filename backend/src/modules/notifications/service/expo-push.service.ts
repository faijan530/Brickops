import { logger } from "../../../core/logger";
import type { NotificationPriority } from "./notification-policy";

type PushDevice = {
  userId: string;
  token: string;
  platform: string;
  provider: string;
};

type PushInput = {
  notificationId: string;
  eventType: string;
  category: string;
  title: string;
  message: string;
  priority: NotificationPriority;
  mobilePath?: string;
  webPath?: string;
  devices: PushDevice[];
};

type ExpoTicket = {
  status?: string;
  id?: string;
  message?: string;
  details?: { error?: string };
};

const EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send";
const EXPO_TOKEN_RE = /^(ExponentPushToken|ExpoPushToken)\[[^\]]+\]$/;
const CHUNK_SIZE = 100;

export function pushBodyForCategory(category: string, message: string) {
  return category.toUpperCase() === "FINANCE"
    ? "Open BrickOps to view this financial update."
    : message;
}

/** @deprecated Use the durable NotificationDeliveryWorker provider boundary instead. */
export class ExpoPushService {
  async send(input: PushInput): Promise<{ invalidTokens: string[] }> {
    const devices = input.devices.filter((device) => device.provider.toUpperCase() === "EXPO" && EXPO_TOKEN_RE.test(device.token));
    if (!devices.length) return { invalidTokens: [] };

    const invalidTokens = new Set<string>();
    for (let index = 0; index < devices.length; index += CHUNK_SIZE) {
      const chunk = devices.slice(index, index + CHUNK_SIZE);
      const messages = chunk.map((device) => ({
        to: device.token,
        title: input.title,
        body: pushBodyForCategory(input.category, input.message),
        sound: input.priority === "URGENT" ? "default" : undefined,
        priority: input.priority === "URGENT" ? "high" : "default",
        channelId: input.priority === "URGENT" ? "brickops-urgent" : "brickops-important",
        data: {
          notificationId: input.notificationId,
          eventType: input.eventType,
          category: input.category,
          priority: input.priority,
          mobilePath: input.mobilePath ?? null,
          webPath: input.webPath ?? null
        }
      }));

      try {
        const response = await fetch(EXPO_PUSH_URL, {
          method: "POST",
          headers: {
            Accept: "application/json",
            "Accept-Encoding": "gzip, deflate",
            "Content-Type": "application/json"
          },
          body: JSON.stringify(messages)
        });

        if (!response.ok) {
          logger.warn({ status: response.status, eventType: input.eventType }, "expo push request failed");
          continue;
        }

        const payload = await response.json() as { data?: ExpoTicket[] | ExpoTicket };
        const tickets = Array.isArray(payload.data) ? payload.data : payload.data ? [payload.data] : [];
        tickets.forEach((ticket, ticketIndex) => {
          if (ticket.status === "error" && ticket.details?.error === "DeviceNotRegistered") {
            const device = chunk[ticketIndex];
            if (device) invalidTokens.add(device.token);
          }
        });
      } catch (error) {
        // Push is an external side effect. A provider/network outage must never make
        // the underlying BrickOps business transaction fail.
        logger.warn({
          eventType: input.eventType,
          errorName: error instanceof Error ? error.name : "UnknownError"
        }, "expo push transport failed");
      }
    }

    return { invalidTokens: [...invalidTokens] };
  }
}
