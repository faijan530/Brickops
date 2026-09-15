"use client";

import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, Clock3, Copy, KeyRound, PhoneCall, RefreshCw, ShieldCheck } from "lucide-react";
import {
  cancelPasswordRecoveryRequest,
  generatePasswordRecoveryCode,
  getPasswordRecoveryRequests,
  recordPasswordRecoveryShare,
  rejectPasswordRecoveryRequest,
  verifyPasswordRecoveryRequest,
  type PasswordRecoveryRequestRow,
  type PasswordRecoveryShareChannel,
  type PasswordRecoveryStatus
} from "@/modules/platform-admin/api";
import { getErrorMessage } from "@/utils/error";

const STATUSES: PasswordRecoveryStatus[] = ["PENDING", "VERIFIED", "CODE_ISSUED", "COMPLETED", "REJECTED", "EXPIRED", "CANCELLED"];
const PAGE_SIZE = 50;

const statusClass: Record<PasswordRecoveryStatus, string> = {
  PENDING: "bg-amber-50 text-amber-700 ring-amber-200",
  VERIFIED: "bg-blue-50 text-blue-700 ring-blue-200",
  CODE_ISSUED: "bg-violet-50 text-violet-700 ring-violet-200",
  COMPLETED: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  REJECTED: "bg-red-50 text-red-700 ring-red-200",
  EXPIRED: "bg-slate-100 text-slate-600 ring-slate-200",
  CANCELLED: "bg-slate-100 text-slate-600 ring-slate-200"
};

export default function PasswordRecoveryAdminPage() {
  const [rows, setRows] = useState<PasswordRecoveryRequestRow[]>([]);
  const [status, setStatus] = useState<PasswordRecoveryStatus | "">("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [oneTimeCode, setOneTimeCode] = useState<{ requestId: string; challengeId: string; code: string; expiresAt: string } | null>(null);
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await getPasswordRecoveryRequests({ page, pageSize: PAGE_SIZE, status: status || undefined });
      setRows(data.rows);
      setTotal(data.total);
    } catch (cause) {
      setError(getErrorMessage(cause, "Unable to load password recovery requests."));
    } finally {
      setLoading(false);
    }
  }, [page, status]);

  useEffect(() => { void load(); }, [load]);

  const run = async (requestId: string, action: () => Promise<unknown>) => {
    setBusyId(requestId); setError(null);
    try { await action(); await load(); } catch (cause) { setError(getErrorMessage(cause, "Unable to complete this recovery action.")); } finally { setBusyId(null); }
  };

  const verify = (row: PasswordRecoveryRequestRow) => {
    if (!window.confirm(`Confirm that you independently verified the identity of ${row.fullName} (${row.mobile}). Do not verify based only on possession of this mobile number.`)) return;
    const note = window.prompt("Optional verification note (do not enter passwords, OTPs or sensitive identity numbers):")?.trim();
    void run(row.id, () => verifyPasswordRecoveryRequest(row.id, note || undefined));
  };

  const generate = (row: PasswordRecoveryRequestRow) => {
    const message = row.status === "CODE_ISSUED" ? "Regenerating invalidates the previous recovery code immediately. Continue?" : "Generate a one-time recovery code valid for 24 hours?";
    if (!window.confirm(message)) return;
    setBusyId(row.id); setError(null); setOneTimeCode(null);
    void generatePasswordRecoveryCode(row.id)
      .then((data) => {
        setOneTimeCode({ requestId: row.id, challengeId: data.challengeId, code: data.temporaryRecoveryCode, expiresAt: data.expiresAt });
        return load();
      })
      .catch((cause) => setError(getErrorMessage(cause, "Unable to generate the recovery code.")))
      .finally(() => setBusyId(null));
  };

  const reasonAction = (row: PasswordRecoveryRequestRow, kind: "reject" | "cancel") => {
    const reason = window.prompt(`${kind === "reject" ? "Reject" : "Cancel"} recovery request. Enter a short reason:`)?.trim();
    if (!reason || reason.length < 3) return;
    void run(row.id, () => kind === "reject" ? rejectPasswordRecoveryRequest(row.id, reason) : cancelPasswordRecoveryRequest(row.id, reason));
  };

  const markShared = (row: PasswordRecoveryRequestRow, channel: PasswordRecoveryShareChannel) => {
    const challengeId = row.challengeId ?? (oneTimeCode?.requestId === row.id ? oneTimeCode.challengeId : null);
    if (!challengeId) {
      setError("The active recovery challenge could not be identified. Refresh the page before recording the share action.");
      return;
    }
    if (!window.confirm("Record that the currently active recovery code was shared through this channel? This does not send a message automatically.")) return;
    void run(row.id, () => recordPasswordRecoveryShare(row.id, challengeId, channel));
  };

  return <div className="space-y-5">
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between"><div><div className="flex items-center gap-2 text-orange-700"><KeyRound className="h-5 w-5" /><span className="text-xs font-semibold uppercase tracking-[0.18em]">Security operations</span></div><h1 className="mt-2 text-2xl font-bold sm:text-3xl">Password recovery</h1><p className="mt-1 max-w-3xl text-sm text-slate-500">Admin-assisted recovery queue. Verify identity independently, generate a temporary code, then share it manually by call, SMS, WhatsApp, or another agreed channel. Plaintext codes are shown only once.</p></div><button onClick={() => void load()} className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700"><RefreshCw className="h-4 w-4" />Refresh</button></div>

    <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-900"><div className="flex gap-2"><ShieldCheck className="mt-0.5 h-5 w-5 shrink-0" /><p><strong>Security rule:</strong> never ask for the user&apos;s existing password or record recovery codes in notes/tickets. Identity verification must happen before code generation. Regeneration invalidates the previous code.</p></div></div>

    {oneTimeCode ? <div className="rounded-2xl border-2 border-violet-300 bg-violet-50 p-5"><div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"><div><p className="text-xs font-bold uppercase tracking-wider text-violet-700">One-time display — copy now</p><p className="mt-2 font-mono text-2xl font-black tracking-widest text-violet-950">{oneTimeCode.code}</p><p className="mt-2 text-sm text-violet-800">Expires {formatDateTime(oneTimeCode.expiresAt)}. Leaving/reloading this page will not reveal it again.</p></div><button onClick={() => void navigator.clipboard.writeText(oneTimeCode.code)} className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-violet-950 px-4 text-sm font-semibold text-white"><Copy className="h-4 w-4" />Copy code</button></div></div> : null}

    <div className="flex flex-wrap gap-2"> <button onClick={() => { setStatus(""); setPage(1); }} className={`rounded-full px-3 py-1.5 text-xs font-semibold ring-1 ${!status ? "bg-slate-950 text-white ring-slate-950" : "bg-white text-slate-600 ring-slate-200"}`}>All</button>{STATUSES.map((item) => <button key={item} onClick={() => { setStatus(item); setPage(1); }} className={`rounded-full px-3 py-1.5 text-xs font-semibold ring-1 ${status === item ? statusClass[item] : "bg-white text-slate-600 ring-slate-200"}`}>{labelStatus(item)}</button>)}</div>

    {error ? <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div> : null}

    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      {loading ? <div className="p-10 text-center text-sm text-slate-500">Loading recovery requests...</div> : rows.length === 0 ? <div className="p-10 text-center"><KeyRound className="mx-auto h-8 w-8 text-slate-300" /><p className="mt-3 font-semibold text-slate-700">No recovery requests match this filter.</p></div> : rows.map((row) => <article key={row.id} className="border-b border-slate-100 p-5 last:border-0"><div className="grid gap-5 xl:grid-cols-[1.2fr_1fr_1fr_1.4fr]">
        <div><div className="flex flex-wrap items-center gap-2"><p className="font-semibold text-slate-950">{row.fullName}</p><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ${statusClass[row.status]}`}>{labelStatus(row.status)}</span></div><p className="mt-1 text-sm font-medium text-orange-700">{row.mobile}</p><p className="mt-1 text-xs text-slate-500">{row.email || "No email"}</p></div>
        <div><p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Business</p><p className="mt-1 text-sm font-medium text-slate-800">{row.businessName}</p><p className="mt-2 text-xs text-slate-500">Requested {formatDateTime(row.requestedAt)}</p></div>
        <div><p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Challenge</p>{row.challengeExpiresAt ? <><p className="mt-1 flex items-center gap-1.5 text-sm text-slate-700"><Clock3 className="h-3.5 w-3.5" />Expires {formatDateTime(row.challengeExpiresAt)}</p><p className="mt-1 text-xs text-slate-500">Attempts {row.challengeAttemptCount ?? 0}/{row.challengeMaxAttempts ?? 5}</p>{row.challengeSharedAt ? <p className="mt-1 flex items-center gap-1 text-xs font-medium text-emerald-700"><CheckCircle2 className="h-3.5 w-3.5" />Shared {formatDateTime(row.challengeSharedAt)}</p> : <p className="mt-1 text-xs text-amber-700">Not marked as shared</p>}</> : <p className="mt-1 text-sm text-slate-500">No active code generated.</p>}</div>
        <div className="flex flex-wrap content-start gap-2">{row.status === "PENDING" ? <button disabled={busyId === row.id} onClick={() => verify(row)} className="rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50">Verify identity</button> : null}{["VERIFIED", "CODE_ISSUED"].includes(row.status) ? <button disabled={busyId === row.id} onClick={() => generate(row)} className="rounded-lg bg-violet-700 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50">{row.status === "CODE_ISSUED" ? "Regenerate code" : "Generate code"}</button> : null}{row.status === "CODE_ISSUED" ? <><button disabled={busyId === row.id} onClick={() => markShared(row, "CALL")} className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 disabled:opacity-50"><PhoneCall className="h-3.5 w-3.5" />Shared by call</button><button disabled={busyId === row.id} onClick={() => markShared(row, "MANUAL_SMS")} className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 disabled:opacity-50">Shared by SMS</button><button disabled={busyId === row.id} onClick={() => markShared(row, "MANUAL_WHATSAPP")} className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 disabled:opacity-50">Shared by WhatsApp</button></> : null}{["PENDING", "VERIFIED"].includes(row.status) ? <button disabled={busyId === row.id} onClick={() => reasonAction(row, "reject")} className="rounded-lg border border-red-200 px-3 py-2 text-xs font-semibold text-red-700 disabled:opacity-50">Reject</button> : null}{["PENDING", "VERIFIED", "CODE_ISSUED"].includes(row.status) ? <button disabled={busyId === row.id} onClick={() => reasonAction(row, "cancel")} className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-600 disabled:opacity-50">Cancel</button> : null}</div>
      </div></article>)}
    </div>

    {pages > 1 ? <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-3"><button disabled={page <= 1 || loading} onClick={() => setPage((v) => Math.max(1, v - 1))} className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold disabled:opacity-40">Previous</button><span className="text-sm text-slate-500">Page {page} of {pages} · {total} requests</span><button disabled={page >= pages || loading} onClick={() => setPage((v) => Math.min(pages, v + 1))} className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold disabled:opacity-40">Next</button></div> : null}
  </div>;
}

function labelStatus(status: PasswordRecoveryStatus) { return status.toLowerCase().replaceAll("_", " ").replace(/^./, (c) => c.toUpperCase()); }
function formatDateTime(value: string) { const date = new Date(value); if (Number.isNaN(date.getTime())) return "—"; return new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(date); }
