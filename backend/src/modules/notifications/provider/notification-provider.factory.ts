import {
  DisabledNotificationProvider,
  type NotificationDeliveryChannel,
  type NotificationDeliveryProvider
} from "./notification-delivery.provider";
import { ExpoNotificationDeliveryProvider } from "./expo-notification-delivery.provider";

export type NotificationProviderRegistry = Record<NotificationDeliveryChannel, NotificationDeliveryProvider>;

export function createNotificationProviderRegistry(): NotificationProviderRegistry {
  return {
    PUSH: new ExpoNotificationDeliveryProvider(),
    EMAIL: new DisabledNotificationProvider("EMAIL", "UNCONFIGURED_EMAIL"),
    SMS: new DisabledNotificationProvider("SMS", "UNCONFIGURED_SMS"),
    WHATSAPP: new DisabledNotificationProvider("WHATSAPP", "UNCONFIGURED_WHATSAPP")
  };
}
