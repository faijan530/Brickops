export type NotificationPriority = "LOW" | "NORMAL" | "HIGH" | "URGENT";

export type NotificationPreferencePolicy = {
  inAppEnabled?: boolean;
  pushEnabled?: boolean;
  minimumPriority?: string;
} | null | undefined;

export const PRIORITY_RANK: Record<NotificationPriority, number> = {
  LOW: 0,
  NORMAL: 1,
  HIGH: 2,
  URGENT: 3
};

export function normalizeMinimumPriority(value?: string): NotificationPriority {
  const normalized = String(value ?? "NORMAL").toUpperCase() as NotificationPriority;
  return normalized in PRIORITY_RANK ? normalized : "NORMAL";
}

export function meetsMinimumPriority(priority: NotificationPriority, minimumPriority?: string) {
  return PRIORITY_RANK[priority] >= PRIORITY_RANK[normalizeMinimumPriority(minimumPriority)];
}

export function shouldDeliverInApp(preference: NotificationPreferencePolicy, priority: NotificationPriority) {
  // URGENT operational/system notifications are mandatory in-app per P2A-05 policy.
  // Optional user preferences may reduce lower-priority noise, but cannot suppress
  // a critical BrickOps condition that requires attention.
  if (priority === "URGENT") return true;
  return (preference?.inAppEnabled ?? true) && meetsMinimumPriority(priority, preference?.minimumPriority);
}

export function shouldDeliverPush(preference: NotificationPreferencePolicy, priority: NotificationPriority) {
  // Push is deliberately opt-in and reserved for attention-worthy events. Routine
  // LOW/NORMAL business activity remains in the persistent in-app inbox.
  return preference?.pushEnabled === true
    && PRIORITY_RANK[priority] >= PRIORITY_RANK.HIGH
    && meetsMinimumPriority(priority, preference?.minimumPriority);
}
