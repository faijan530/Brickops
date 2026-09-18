"use client";

import { useEffect, useState } from "react";

export function ShareComposer(props: {
  open: boolean;
  title: string;
  initialMessage: string;
  busy?: boolean;
  statusMessage?: string | null;
  onClose: () => void;
  onShare: (message: string) => Promise<void> | void;
}) {
  const [message, setMessage] = useState(props.initialMessage);
  useEffect(() => setMessage(props.initialMessage), [props.initialMessage, props.open]);
  if (!props.open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4" role="dialog" aria-modal="true" aria-label={props.title}>
      <div className="w-full max-w-lg rounded-2xl bg-white p-5 shadow-xl">
        <div className="flex items-start justify-between gap-3">
          <div><h3 className="text-lg font-semibold text-slate-900">{props.title}</h3><p className="mt-1 text-sm text-slate-500">Review or edit the customer-facing message before opening the share flow.</p></div>
          <button type="button" className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm" onClick={props.onClose} disabled={props.busy}>Close</button>
        </div>
        <textarea className="mt-4 min-h-40 w-full rounded-xl border border-slate-300 p-3 text-sm text-slate-900 outline-none focus:border-emerald-600" value={message} maxLength={1000} onChange={(event) => setMessage(event.target.value)} />
        {props.statusMessage ? <p className="mt-2 text-sm text-slate-600">{props.statusMessage}</p> : null}
        <div className="mt-4 flex justify-end gap-2">
          <button type="button" className="rounded-lg border border-slate-300 px-4 py-2 text-sm" onClick={props.onClose} disabled={props.busy}>Cancel</button>
          <button type="button" className="onboard-btn-primary px-4 py-2" onClick={() => void props.onShare(message.trim())} disabled={props.busy || !message.trim()}>{props.busy ? "Preparing..." : "Share"}</button>
        </div>
      </div>
    </div>
  );
}
