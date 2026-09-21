import { apiClient } from "./client";
import { useAuthStore } from "@/store/auth.store";
import type { ApiResponse } from "@/types/api";

export type NotificationPriority = "LOW" | "NORMAL" | "HIGH" | "URGENT";

export type NotificationItem = {
  id: string;
  eventType: string;
  category: string;
  title: string;
  message: string;
  priority: NotificationPriority;
  referenceType?: string | null;
  referenceId?: string | null;
  webPath?: string | null;
  mobilePath?: string | null;
  metadata?: unknown;
  createdAt: string;
  seenAt?: string | null;
  readAt?: string | null;
};

export type NotificationList = {
  rows: NotificationItem[];
  unreadCount: number;
  page: number;
  pageSize: number;
};

export type NotificationPreference = {
  category: string;
  inAppEnabled: boolean;
  pushEnabled: boolean;
  emailEnabled: boolean;
  smsEnabled: boolean;
  minimumPriority: NotificationPriority;
};

export function safeNotificationWebPath(value: unknown) {
  return typeof value === "string"
    && value.startsWith("/")
    && !value.startsWith("//")
    && !value.includes("://")
    ? value
    : "/dashboard/notifications";
}

export function notificationStreamReconnectDelay(attempt: number) {
  const safeAttempt = Math.max(0, Math.min(5, Math.trunc(attempt)));
  return Math.min(30_000, 1_000 * (2 ** safeAttempt));
}

export async function getNotifications(status: "all" | "unread" = "all", page = 1, pageSize = 20) {
  const response = await apiClient.get<ApiResponse<NotificationList>>("/notifications", { params: { status, page, pageSize } });
  return response.data.data;
}

export async function getUnreadNotificationCount() {
  const response = await apiClient.get<ApiResponse<{ unreadCount: number }>>("/notifications/unread-count");
  return response.data.data.unreadCount;
}

export async function markNotificationRead(id: string, read = true) {
  const response = await apiClient.patch<ApiResponse<{ id: string; read: boolean; unreadCount: number }>>(`/notifications/${id}/${read ? "read" : "unread"}`);
  return response.data.data;
}

export async function markAllNotificationsRead() {
  const response = await apiClient.post<ApiResponse<{ updated: number; unreadCount: number }>>("/notifications/mark-all-read");
  return response.data.data;
}

export async function markNotificationsSeen() {
  await apiClient.post("/notifications/seen");
}

export async function getNotificationPreferences() {
  const response = await apiClient.get<ApiResponse<NotificationPreference[]>>("/notifications/preferences");
  return response.data.data;
}

export async function updateNotificationPreference(category: string, patch: Partial<Omit<NotificationPreference, "category">>) {
  const response = await apiClient.patch<ApiResponse<NotificationPreference>>(`/notifications/preferences/${category}`, patch);
  return response.data.data;
}

export async function registerNotificationDevice(input: { platform: "WEB" | "ANDROID" | "IOS"; provider: string; token: string }) {
  await apiClient.post("/notifications/devices", input);
}

export function subscribeToNotifications(onEvent: (event: { type: string; data: any }) => void) {
  const controller = new AbortController();
  const baseURL = String(apiClient.defaults.baseURL ?? "").replace(/\/$/, "");
  let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  let stopped = false;
  let attempt = 0;

  const scheduleReconnect = () => {
    if (stopped || controller.signal.aborted || reconnectTimer) return;
    const delay = notificationStreamReconnectDelay(attempt);
    attempt += 1;
    reconnectTimer = setTimeout(() => {
      reconnectTimer = null;
      void connect();
    }, delay);
  };

  const connect = async () => {
    if (stopped || controller.signal.aborted || !baseURL) return;
    const token = useAuthStore.getState().accessToken;
    if (!token) return;

    try {
      const response = await fetch(`${baseURL}/notifications/stream`, {
        headers: { Authorization: `Bearer ${token}`, Accept: "text/event-stream" },
        signal: controller.signal
      });
      if (!response.ok || !response.body) {
        scheduleReconnect();
        return;
      }

      attempt = 0;
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      while (!stopped && !controller.signal.aborted) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const frames = buffer.split("\n\n");
        buffer = frames.pop() ?? "";
        for (const frame of frames) {
          if (!frame || frame.startsWith(":")) continue;
          const eventType = frame.split("\n").find((line) => line.startsWith("event:"))?.slice(6).trim();
          const dataLine = frame.split("\n").find((line) => line.startsWith("data:"));
          if (!eventType || !dataLine) continue;
          try {
            onEvent({ type: eventType, data: JSON.parse(dataLine.slice(5).trim()) });
          } catch {
            // Ignore a malformed frame; persistent inbox/fallback refresh remains authoritative.
          }
        }
      }
      scheduleReconnect();
    } catch (error) {
      if (!stopped && !controller.signal.aborted) {
        console.warn("Notification stream disconnected", error);
        scheduleReconnect();
      }
    }
  };

  void connect();

  return () => {
    stopped = true;
    if (reconnectTimer) clearTimeout(reconnectTimer);
    controller.abort();
  };
}
