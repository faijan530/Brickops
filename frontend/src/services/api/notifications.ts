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
  const token = useAuthStore.getState().accessToken;
  const baseURL = String(apiClient.defaults.baseURL ?? "").replace(/\/$/, "");
  if (!token || !baseURL) return () => controller.abort();

  void (async () => {
    try {
      const response = await fetch(`${baseURL}/notifications/stream`, {
        headers: { Authorization: `Bearer ${token}`, Accept: "text/event-stream" },
        signal: controller.signal
      });
      if (!response.ok || !response.body) return;
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      while (!controller.signal.aborted) {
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
          try { onEvent({ type: eventType, data: JSON.parse(dataLine.slice(5).trim()) }); } catch { /* ignore malformed frame */ }
        }
      }
    } catch (error) {
      if (!controller.signal.aborted) console.warn("Notification stream disconnected", error);
    }
  })();

  return () => controller.abort();
}
