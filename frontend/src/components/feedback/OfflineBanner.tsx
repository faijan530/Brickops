"use client";

import { useEffect, useState } from "react";

export function OfflineBanner() {
  const [offlineMessage, setOfflineMessage] = useState<string | null>(null);

  useEffect(() => {
    const onOffline = () => setOfflineMessage("No internet connection. Some actions may be unavailable.");
    const onOnline = () => setOfflineMessage(null);
    const onApiOffline = (event: Event) => {
      const detail = (event as CustomEvent<string>).detail;
      setOfflineMessage(detail || "Unable to reach the server.");
    };

    window.addEventListener("offline", onOffline);
    window.addEventListener("online", onOnline);
    window.addEventListener("brickops:offline", onApiOffline);

    if (!navigator.onLine) onOffline();

    return () => {
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("online", onOnline);
      window.removeEventListener("brickops:offline", onApiOffline);
    };
  }, []);

  if (!offlineMessage) return null;

  return (
    <div className="fixed inset-x-0 top-0 z-[100] border-b border-amber-200 bg-amber-50 px-4 py-2 text-center text-sm text-amber-900">
      {offlineMessage}
    </div>
  );
}
