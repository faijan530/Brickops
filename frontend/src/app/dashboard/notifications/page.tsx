"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Bell, CheckCheck, CircleAlert } from "lucide-react";
import {
  getNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  safeNotificationWebPath,
  subscribeToNotifications,
  type NotificationItem
} from "@/services/api/notifications";

function formatWhen(value: string) {
  return new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
}

export default function NotificationsPage() {
  const router = useRouter();
  const [status, setStatus] = useState<"all" | "unread">("all");
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = async (nextStatus = status, showLoading = true) => {
    if (showLoading) setLoading(true);
    try {
      const data = await getNotifications(nextStatus, 1, 50);
      setItems(data.rows);
      setUnreadCount(data.unreadCount);
      setError(null);
    } catch {
      setError("Unable to refresh notifications.");
    } finally {
      if (showLoading) setLoading(false);
    }
  };

  useEffect(() => { void refresh(status); }, [status]);

  useEffect(() => subscribeToNotifications((event) => {
    if (event.type === "notification.count" && typeof event.data?.unreadCount === "number") {
      setUnreadCount(event.data.unreadCount);
      return;
    }
    if (event.type === "notification.created" || event.type === "notification.updated") {
      void refresh(status, false);
    }
  }), [status]);

  useEffect(() => {
    const onFocus = () => void refresh(status, false);
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [status]);

  const markAll = async () => {
    try {
      await markAllNotificationsRead();
      setUnreadCount(0);
      if (status === "unread") setItems([]);
      else setItems((current) => current.map((item) => ({ ...item, readAt: item.readAt ?? new Date().toISOString() })));
      setError(null);
    } catch {
      setError("Unable to mark notifications as read.");
    }
  };

  const openItem = async (item: NotificationItem) => {
    const destination = safeNotificationWebPath(item.webPath);
    try {
      if (!item.readAt) {
        const result = await markNotificationRead(item.id, true);
        setUnreadCount(result.unreadCount);
        setItems((current) => current.map((row) => row.id === item.id ? { ...row, readAt: new Date().toISOString() } : row));
      }
      setError(null);
    } catch {
      setError("Unable to update this notification.");
    } finally {
      router.push(destination);
    }
  };

  return (
    <div className="mx-auto w-full max-w-4xl space-y-6 px-4 py-6 sm:px-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Notification Center</h2>
          <p className="mt-1 text-sm text-slate-600">Important activity that is relevant to your role and plant access.</p>
        </div>
        <div className="flex gap-2">
          <Link href="/dashboard/notifications/settings" className="rounded-xl border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">Preferences</Link>
          <button type="button" disabled={unreadCount === 0} onClick={() => void markAll()} className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-3 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-40">
            <CheckCheck className="h-4 w-4" /> Mark all as read
          </button>
        </div>
      </div>

      <div className="flex items-center justify-between gap-3 border-b border-slate-200">
        <div className="flex gap-5">
          {(["all", "unread"] as const).map((value) => (
            <button key={value} type="button" onClick={() => setStatus(value)} className={`border-b-2 px-1 py-3 text-sm font-semibold ${status === value ? "border-[#C2410C] text-[#C2410C]" : "border-transparent text-slate-500"}`}>
              {value === "all" ? "All" : `Unread${unreadCount ? ` (${unreadCount})` : ""}`}
            </button>
          ))}
        </div>
        <span className="text-xs text-slate-500">Unread: {unreadCount}</span>
      </div>

      {error ? (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700" role="status">
          <span>{error}</span>
          <button type="button" onClick={() => void refresh(status)} className="font-semibold underline">Retry</button>
        </div>
      ) : null}

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        {loading ? (
          <div className="space-y-3 p-4">{[0, 1, 2, 3].map((key) => <div key={key} className="h-20 animate-pulse rounded-xl bg-slate-100" />)}</div>
        ) : items.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <Bell className="mx-auto h-10 w-10 text-slate-300" />
            <h3 className="mt-4 font-semibold text-slate-800">{status === "unread" ? "No unread notifications" : "No notifications yet"}</h3>
            <p className="mx-auto mt-1 max-w-md text-sm text-slate-500">Routine save confirmations stay as toasts. Only relevant, persistent activity appears here.</p>
          </div>
        ) : items.map((item) => (
          <button key={item.id} type="button" onClick={() => void openItem(item)} className={`block w-full border-b border-slate-100 p-4 text-left last:border-b-0 hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#C2410C] ${item.readAt ? "" : "bg-orange-50/30"}`}>
            <div className="flex gap-4">
              <div className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${item.priority === "URGENT" ? "bg-red-50 text-red-700" : item.priority === "HIGH" ? "bg-amber-50 text-amber-700" : "bg-slate-100 text-slate-600"}`}>
                {item.priority === "URGENT" || item.priority === "HIGH" ? <CircleAlert className="h-5 w-5" /> : <Bell className="h-5 w-5" />}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className={`${item.readAt ? "font-medium" : "font-semibold"} text-slate-900`}>{item.title}</h3>
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">{item.category}</span>
                  {(item.priority === "HIGH" || item.priority === "URGENT") ? <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-700">{item.priority}</span> : null}
                  {!item.readAt ? <span className="h-2 w-2 rounded-full bg-[#C2410C]" aria-label="Unread" /> : null}
                </div>
                <p className="mt-1 text-sm text-slate-600">{item.message}</p>
                <p className="mt-2 text-xs text-slate-400">{formatWhen(item.createdAt)}</p>
              </div>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}
