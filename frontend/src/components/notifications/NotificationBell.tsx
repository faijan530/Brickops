"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Bell, CheckCheck, CircleAlert, X } from "lucide-react";
import {
  getNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  markNotificationsSeen,
  safeNotificationWebPath,
  subscribeToNotifications,
  type NotificationItem
} from "@/services/api/notifications";

function relativeTime(value: string) {
  const seconds = Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 1000));
  if (seconds < 60) return "Just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

function priorityClass(priority: NotificationItem["priority"]) {
  if (priority === "URGENT") return "bg-red-50 text-red-700";
  if (priority === "HIGH") return "bg-amber-50 text-amber-700";
  return "bg-slate-50 text-slate-600";
}

export function NotificationBell() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = async () => {
    try {
      const data = await getNotifications("all", 1, 8);
      setItems(data.rows);
      setUnreadCount(data.unreadCount);
      setError(null);
    } catch {
      setError("Unable to refresh notifications.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void refresh();
    const unsubscribe = subscribeToNotifications((event) => {
      if (event.type === "notification.created") {
        setItems((current) => [event.data as NotificationItem, ...current].slice(0, 8));
      }
      if (event.type === "notification.count" && typeof event.data?.unreadCount === "number") {
        setUnreadCount(event.data.unreadCount);
      }
    });
    const interval = window.setInterval(() => void refresh(), 60_000);
    const onFocus = () => void refresh();
    window.addEventListener("focus", onFocus);
    return () => {
      unsubscribe();
      window.clearInterval(interval);
      window.removeEventListener("focus", onFocus);
    };
  }, []);

  const badge = useMemo(() => unreadCount > 99 ? "99+" : String(unreadCount), [unreadCount]);

  const toggle = () => {
    const next = !open;
    setOpen(next);
    if (next) void markNotificationsSeen().catch(() => setError("Unable to update notification state."));
  };

  const markAll = async () => {
    try {
      await markAllNotificationsRead();
      setItems((current) => current.map((item) => ({ ...item, readAt: item.readAt ?? new Date().toISOString() })));
      setUnreadCount(0);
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
        setItems((current) => current.map((row) => row.id === item.id ? { ...row, readAt: new Date().toISOString() } : row));
        setUnreadCount(result.unreadCount);
      }
      setError(null);
    } catch {
      setError("Unable to update this notification.");
    } finally {
      setOpen(false);
      router.push(destination);
    }
  };

  return (
    <div className="relative">
      <button
        type="button"
        onClick={toggle}
        className="relative inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-[#C2410C]"
        aria-label={unreadCount ? `Notifications, ${unreadCount} unread` : "Notifications"}
        title="Notifications"
        aria-expanded={open}
      >
        <Bell className="h-4 w-4" />
        {unreadCount > 0 ? (
          <span className="absolute -right-1.5 -top-1.5 min-w-5 rounded-full bg-red-600 px-1.5 py-0.5 text-center text-[10px] font-bold leading-4 text-white" aria-hidden="true">
            {badge}
          </span>
        ) : null}
      </button>

      {open ? (
        <div className="absolute right-0 top-12 z-50 w-[min(92vw,390px)] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
            <div>
              <p className="font-semibold text-slate-900">Notifications</p>
              <p className="text-xs text-slate-500">{unreadCount ? `${unreadCount} unread` : "You’re all caught up"}</p>
            </div>
            <div className="flex items-center gap-1">
              {unreadCount > 0 ? (
                <button type="button" onClick={() => void markAll()} className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100" title="Mark all as read">
                  <CheckCheck className="h-4 w-4" /> Mark all read
                </button>
              ) : null}
              <button type="button" onClick={() => setOpen(false)} className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100" aria-label="Close notifications">
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {error ? (
            <div className="border-b border-rose-100 bg-rose-50 px-4 py-2 text-xs text-rose-700" role="status">
              {error} <button type="button" onClick={() => void refresh()} className="font-semibold underline">Retry</button>
            </div>
          ) : null}

          <div className="max-h-[420px] overflow-y-auto">
            {loading ? (
              <div className="space-y-3 p-4" aria-label="Loading notifications">
                {[0, 1, 2].map((key) => <div key={key} className="h-16 animate-pulse rounded-xl bg-slate-100" />)}
              </div>
            ) : items.length === 0 ? (
              <div className="px-6 py-10 text-center">
                <Bell className="mx-auto mb-3 h-8 w-8 text-slate-300" />
                <p className="font-medium text-slate-700">No notifications yet</p>
                <p className="mt-1 text-sm text-slate-500">Important activity that needs your attention will appear here.</p>
              </div>
            ) : items.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => void openItem(item)}
                className={`block w-full border-b border-slate-100 px-4 py-3 text-left transition hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#C2410C] ${item.readAt ? "bg-white" : "bg-orange-50/40"}`}
              >
                <div className="flex gap-3">
                  <div className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${priorityClass(item.priority)}`}>
                    {item.priority === "HIGH" || item.priority === "URGENT" ? <CircleAlert className="h-4 w-4" /> : <Bell className="h-4 w-4" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-3">
                      <p className={`truncate text-sm ${item.readAt ? "font-medium text-slate-700" : "font-semibold text-slate-900"}`}>{item.title}</p>
                      {!item.readAt ? <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-[#C2410C]" aria-label="Unread" /> : null}
                    </div>
                    <p className="mt-0.5 line-clamp-2 text-xs text-slate-600">{item.message}</p>
                    <p className="mt-1 text-[11px] text-slate-400">{relativeTime(item.createdAt)}</p>
                  </div>
                </div>
              </button>
            ))}
          </div>

          <div className="border-t border-slate-100 p-2">
            <Link href="/dashboard/notifications" onClick={() => setOpen(false)} className="block rounded-xl px-3 py-2 text-center text-sm font-semibold text-[#C2410C] hover:bg-orange-50">
              View all notifications
            </Link>
          </div>
        </div>
      ) : null}
    </div>
  );
}
