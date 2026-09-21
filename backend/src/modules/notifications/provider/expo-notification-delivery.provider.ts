import { pushBodyForCategory } from "../service/expo-push.service";
import {
  NotificationProviderError,
  type NotificationDeliveryProvider,
  type NotificationProviderSendInput,
  type NotificationProviderSendResult
} from "./notification-delivery.provider";

const EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send";
const EXPO_TOKEN_RE = /^(ExponentPushToken|ExpoPushToken)\[[^\]]+\]$/;
const CHUNK_SIZE = 100;

type ExpoTicket = {
  status?: string;
  id?: string;
  message?: string;
  details?: { error?: string };
};

export class ExpoNotificationDeliveryProvider implements NotificationDeliveryProvider {
  readonly channel = "PUSH" as const;
  readonly name = "EXPO";

  isConfigured() {
    return true;
  }

  async send(input: NotificationProviderSendInput): Promise<NotificationProviderSendResult> {
    const valid = [...new Set(input.destinations.map((value) => value.trim()).filter((value) => EXPO_TOKEN_RE.test(value)))];
    const invalid = input.destinations.filter((value) => !EXPO_TOKEN_RE.test(value.trim()));

    if (!valid.length) {
      throw new NotificationProviderError({
        message: "No valid Expo destination is available",
        code: "PUSH_DESTINATION_INVALID",
        transient: false,
        invalidDestinations: invalid
      });
    }

    const invalidDestinations = new Set(invalid);
    const ticketIds: string[] = [];
    let accepted = 0;
    let lastTicketError: { code: string; message: string; transient: boolean } | null = null;

    for (let index = 0; index < valid.length; index += CHUNK_SIZE) {
      const chunk = valid.slice(index, index + CHUNK_SIZE);
      let response: Response;
      try {
        response = await fetch(EXPO_PUSH_URL, {
          method: "POST",
          headers: {
            Accept: "application/json",
            "Accept-Encoding": "gzip, deflate",
            "Content-Type": "application/json"
          },
          body: JSON.stringify(chunk.map((token) => ({
            to: token,
            title: input.title,
            body: pushBodyForCategory(input.category, input.message),
            sound: input.priority === "URGENT" ? "default" : undefined,
            priority: input.priority === "URGENT" ? "high" : "default",
            channelId: input.priority === "URGENT" ? "brickops-urgent" : "brickops-important",
            data: {
              notificationId: input.notificationId ?? null,
              priority: input.priority,
              mobilePath: input.mobilePath ?? null,
              webPath: input.webPath ?? null
            }
          })))
        });
      } catch {
        if (accepted > 0) break;
        throw new NotificationProviderError({
          message: "Expo push transport failed",
          code: "PROVIDER_NETWORK_ERROR",
          transient: true
        });
      }

      if (!response.ok) {
        if (accepted > 0) break;
        throw new NotificationProviderError({
          message: `Expo push returned HTTP ${response.status}`,
          code: `PROVIDER_HTTP_${response.status}`,
          transient: response.status === 408 || response.status === 429 || response.status >= 500
        });
      }

      const payload = await response.json() as { data?: ExpoTicket[] | ExpoTicket };
      const tickets = Array.isArray(payload.data) ? payload.data : payload.data ? [payload.data] : [];

      for (let ticketIndex = 0; ticketIndex < tickets.length; ticketIndex++) {
        const ticket = tickets[ticketIndex];
        const destination = chunk[ticketIndex];
        if (ticket.status === "ok") {
          accepted += 1;
          if (ticket.id) ticketIds.push(ticket.id);
          continue;
        }

        const providerError = ticket.details?.error ?? null;
        if (providerError === "DeviceNotRegistered" && destination) {
          invalidDestinations.add(destination);
          continue;
        }

        if (ticket.status === "error") {
          const transient = providerError === "MessageRateExceeded";
          lastTicketError = {
            code: providerError ? `EXPO_${providerError}` : "EXPO_TICKET_ERROR",
            message: ticket.message ?? "Expo rejected push message",
            transient
          };
        }
      }
    }

    if (accepted === 0) {
      if (lastTicketError) {
        throw new NotificationProviderError({
          message: lastTicketError.message,
          code: lastTicketError.code,
          transient: lastTicketError.transient,
          invalidDestinations: [...invalidDestinations]
        });
      }
      throw new NotificationProviderError({
        message: "Expo has no active destination for this delivery",
        code: "PUSH_DESTINATION_INVALID",
        transient: false,
        invalidDestinations: [...invalidDestinations]
      });
    }

    return {
      providerMessageId: ticketIds[0] ?? null,
      invalidDestinations: [...invalidDestinations]
    };
  }
}
