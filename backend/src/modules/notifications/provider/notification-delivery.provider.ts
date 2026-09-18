export type NotificationDeliveryChannel = "PUSH" | "EMAIL" | "SMS" | "WHATSAPP";

export type NotificationProviderSendInput = {
  deliveryId: string;
  tenantId: string;
  userId?: string | null;
  notificationId?: string | null;
  title: string;
  message: string;
  category: string;
  priority: "LOW" | "NORMAL" | "HIGH" | "URGENT";
  mobilePath?: string | null;
  webPath?: string | null;
  destinations: string[];
};

export type NotificationProviderSendResult = {
  providerMessageId?: string | null;
  invalidDestinations?: string[];
};

export class NotificationProviderError extends Error {
  readonly code: string;
  readonly transient: boolean;
  readonly invalidDestinations: string[];

  constructor(input: {
    message: string;
    code: string;
    transient: boolean;
    invalidDestinations?: string[];
  }) {
    super(input.message);
    this.code = input.code;
    this.transient = input.transient;
    this.invalidDestinations = input.invalidDestinations ?? [];
  }
}

export interface NotificationDeliveryProvider {
  readonly channel: NotificationDeliveryChannel;
  readonly name: string;
  isConfigured(): boolean;
  send(input: NotificationProviderSendInput): Promise<NotificationProviderSendResult>;
}

export function maskNotificationDestination(channel: NotificationDeliveryChannel, destination: string) {
  const value = destination.trim();
  if (!value) return null;

  if (channel === "EMAIL") {
    const at = value.indexOf("@");
    if (at <= 0) return "***";
    const local = value.slice(0, at);
    const domain = value.slice(at + 1);
    return \`\${local.slice(0, 1)}***@\${domain}\`;
  }

  if (channel === "SMS" || channel === "WHATSAPP") {
    const digits = value.replace(/\D/g, "");
    return digits.length >= 4 ? \`***\${digits.slice(-4)}\` : "***";
  }

  return value.length > 8 ? \`***\${value.slice(-8)}\` : "***";
}

export class DisabledNotificationProvider implements NotificationDeliveryProvider {
  constructor(
    readonly channel: NotificationDeliveryChannel,
    readonly name: string
  ) {}

  isConfigured() {
    return false;
  }

  async send(_input: NotificationProviderSendInput): Promise<NotificationProviderSendResult> {
    throw new NotificationProviderError({
      message: \`\${this.channel} notification provider is not configured\`,
      code: "PROVIDER_NOT_CONFIGURED",
      transient: false
    });
  }
}
