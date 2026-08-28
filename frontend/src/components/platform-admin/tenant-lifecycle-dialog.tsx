"use client";

import { AlertTriangle, Ban, DatabaseZap, RotateCcw, ShieldCheck, Trash2, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import {
  cancelTenantDeletion,
  finalizeTenantDeletion,
  getTenantLifecycle,
  reactivateTenant,
  scheduleTenantDeletion,
  suspendTenant,
  type PlatformTenantRow,
  type TenantLifecycle
} from "@/modules/platform-admin/api";
import {
  getTenantBusinessResetPreview,
  resetTenantBusinessData,
  type TenantBusinessResetPreview
} from "@/modules/platform-admin/business-reset";
import { usePlatformAdminStore } from "@/store/platform-admin.store";
import { getErrorMessage } from "@/utils/error";

type Props = { tenant: PlatformTenantRow; onClose: () => void; onChanged: () => void | Promise<void> };

export function TenantLifecycleDialog({ tenant, onClose, onChanged }: Props) {
  const admin = usePlatformAdminStore((state) => state.admin);
  const canMutate = admin?.role === "SUPER_ADMIN";
  const [lifecycle, setLifecycle] = useState<TenantLifecycle | null>(null);
  const [reason, setReason] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resetPreview, setResetPreview] = useState<TenantBusinessResetPreview | null>(null);
  const [resetName, setResetName] = useState("");
  const [resetKeyword, setResetKeyword] = useState("");

  const load = async () => {
    setLoading(true);
    setError(null);
    try { setLifecycle(await getTenantLifecycle(tenant.id)); }
    catch (err) { setError(getErrorMessage(err, "Unable to load tenant lifecycle.")); }
    finally { setLoading(false); }
  };

  useEffect(() => { void load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [tenant.id]);

  const deletionDeadlinePassed = useMemo(() => {
    if (!lifecycle?.deletionEffectiveAt) return false;
    return new Date(lifecycle.deletionEffectiveAt).getTime() <= Date.now();
  }, [lifecycle?.deletionEffectiveAt]);

  const run = async (action: "suspend" | "reactivate" | "schedule" | "cancel" | "finalize") => {
    if (!canMutate) return;
    setPending(true); setError(null);
    try {
      let result: TenantLifecycle;
      if (action === "suspend") result = await suspendTenant(tenant.id, reason);
      else if (action === "reactivate") result = await reactivateTenant(tenant.id, reason);
      else if (action === "schedule") result = await scheduleTenantDeletion(tenant.id, { reason, confirmBusinessName: confirmation });
      else if (action === "cancel") result = await cancelTenantDeletion(tenant.id, reason);
      else result = await finalizeTenantDeletion(tenant.id, { reason, confirmBusinessName: confirmation });
      setLifecycle(result); setReason(""); setConfirmation(""); setResetPreview(null);
      await onChanged();
      if (result.lifecycleStatus === "PERMANENTLY_DELETED") onClose();
    } catch (err) { setError(getErrorMessage(err, "Unable to update tenant lifecycle.")); }
    finally { setPending(false); }
  };

  const previewReset = async () => {
    setPending(true); setError(null);
    try { setResetPreview(await getTenantBusinessResetPreview(tenant.id)); }
    catch (err) { setError(getErrorMessage(err, "Unable to preview business-data reset.")); }
    finally { setPending(false); }
  };

  const runReset = async () => {
    if (!canMutate || !resetPreview) return;
    setPending(true); setError(null);
    try {
      await resetTenantBusinessData(tenant.id, {
        reason,
        confirmBusinessName: resetName,
        confirmationText: "RESET",
        idempotencyKey: crypto.randomUUID()
      });
      setReason(""); setResetName(""); setResetKeyword(""); setResetPreview(null);
      await onChanged();
      await load();
    } catch (err) { setError(getErrorMessage(err, "Unable to reset tenant business data.")); }
    finally { setPending(false); }
  };

  const reasonReady = reason.trim().length >= 3;
  const confirmationReady = confirmation === tenant.businessName;
  const resetReady = reasonReady && resetName === tenant.businessName && resetKeyword === "RESET";
  const status = lifecycle?.lifecycleStatus;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4" role="dialog" aria-modal="true" aria-label={`Manage ${tenant.businessName}`}>
      <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white shadow-2xl">
        <div className="flex items-start justify-between border-b border-slate-200 p-5">
          <div><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Tenant lifecycle</p><h2 className="mt-1 text-xl font-bold text-slate-950">{tenant.businessName}</h2><p className="mt-1 text-sm text-slate-500">{tenant.owner?.fullName ?? "No owner"} · {tenant._count.users} users · {tenant._count.plants} plants</p></div>
          <button type="button" onClick={onClose} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100" aria-label="Close"><X className="h-5 w-5" /></button>
        </div>

        <div className="space-y-5 p-5">
          {loading ? <div className="h-24 animate-pulse rounded-xl bg-slate-100" /> : null}
          {error ? <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div> : null}
          {lifecycle ? <div className="rounded-xl border border-slate-200 bg-slate-50 p-4"><div className="flex flex-wrap items-center justify-between gap-3"><div className="flex items-center gap-2"><ShieldCheck className="h-5 w-5 text-slate-700" /><span className="font-semibold text-slate-900">Platform status</span></div><span className="rounded-full bg-white px-3 py-1 text-xs font-bold text-slate-800 shadow-sm">{lifecycle.lifecycleStatus.replaceAll("_", " ")}</span></div>{lifecycle.lifecycleStatus === "DELETION_SCHEDULED" ? <div className="mt-3 text-sm leading-6 text-slate-600"><p>Tenant access is blocked and identifiers remain reserved during recovery.</p><p className="font-semibold text-slate-800">{deletionDeadlinePassed ? "Permanent deletion is ready to finalize." : `Permanent deletion available: ${formatDateTime(lifecycle.deletionEffectiveAt)}`}</p></div> : null}</div> : null}
          {!canMutate ? <div className="rounded-xl bg-blue-50 p-3 text-sm text-blue-800">Support Admin has read-only access. Only Super Admin can change tenant lifecycle state.</div> : null}

          {canMutate && lifecycle && lifecycle.lifecycleStatus !== "PERMANENTLY_DELETED" ? <div className="space-y-4">
            <label className="block text-sm font-medium text-slate-800">Reason <span className="text-red-600">*</span><textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={3} maxLength={500} placeholder="Required for the audit trail" className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2" /></label>

            {status === "ACTIVE" ? <button type="button" disabled={pending || !reasonReady} onClick={() => void run("suspend")} className="inline-flex h-11 items-center rounded-xl border border-amber-300 bg-amber-50 px-4 text-sm font-semibold text-amber-900 disabled:opacity-50"><Ban className="mr-2 h-4 w-4" />Suspend tenant</button> : null}
            {status === "SUSPENDED" ? <button type="button" disabled={pending || !reasonReady} onClick={() => void run("reactivate")} className="inline-flex h-11 items-center rounded-xl bg-slate-950 px-4 text-sm font-semibold text-white disabled:opacity-50"><RotateCcw className="mr-2 h-4 w-4" />Reactivate tenant</button> : null}

            {status !== "DELETION_SCHEDULED" ? <div className="rounded-xl border border-orange-200 bg-orange-50 p-4">
              <div className="flex gap-3"><DatabaseZap className="mt-0.5 h-5 w-5 flex-none text-orange-700" /><div><p className="font-semibold text-orange-950">Reset business data, keep this account</p><p className="mt-1 text-sm leading-6 text-orange-800">For trial/demo cleanup before real use. Keeps tenant, users, subscription, billing and original trial eligibility, but permanently clears plant/business transactions and setup.</p></div></div>
              {!resetPreview ? <button type="button" disabled={pending} onClick={() => void previewReset()} className="mt-3 inline-flex h-10 items-center rounded-xl border border-orange-300 bg-white px-3 text-sm font-semibold text-orange-900 disabled:opacity-50">Preview reset impact</button> : <div className="mt-3 space-y-3 rounded-xl border border-orange-200 bg-white p-3">
                <p className="text-sm font-semibold text-slate-900">{resetPreview.rowCountManifest.total.toLocaleString("en-IN")} business rows will be removed.</p>
                <p className="text-xs leading-5 text-slate-600">Users, login identity, plan/subscription, billing history and trial dates are preserved. Onboarding returns to Plant Setup.</p>
                <label className="block text-xs font-semibold text-orange-900">Type exact tenant name<input value={resetName} onChange={(e) => setResetName(e.target.value)} placeholder={tenant.businessName} className="mt-1 h-10 w-full rounded-xl border border-orange-300 px-3 text-sm text-slate-900" /></label>
                <label className="block text-xs font-semibold text-orange-900">Type RESET<input value={resetKeyword} onChange={(e) => setResetKeyword(e.target.value)} placeholder="RESET" className="mt-1 h-10 w-full rounded-xl border border-orange-300 px-3 text-sm font-bold tracking-wider text-slate-900" /></label>
                <div className="flex gap-2"><button type="button" disabled={pending || !resetReady} onClick={() => void runReset()} className="inline-flex h-10 items-center rounded-xl bg-orange-700 px-3 text-sm font-semibold text-white disabled:opacity-50"><DatabaseZap className="mr-2 h-4 w-4" />Reset business data</button><button type="button" disabled={pending} onClick={() => { setResetPreview(null); setResetName(""); setResetKeyword(""); }} className="h-10 rounded-xl border border-slate-300 px-3 text-sm">Cancel</button></div>
              </div>}
            </div> : null}

            {status === "DELETION_SCHEDULED" && !deletionDeadlinePassed ? <div className="rounded-xl border border-blue-200 bg-blue-50 p-4"><p className="text-sm font-semibold text-blue-950">Recovery window</p><p className="mt-1 text-sm leading-6 text-blue-800">Cancelling restores the tenant to its previous safe platform state. No business or financial history is removed.</p><button type="button" disabled={pending || !reasonReady || deletionDeadlinePassed} onClick={() => void run("cancel")} className="mt-3 inline-flex h-10 items-center rounded-xl bg-white px-3 text-sm font-semibold text-blue-800 shadow-sm disabled:opacity-50"><RotateCcw className="mr-2 h-4 w-4" />Cancel scheduled deletion</button></div> : null}

            {status !== "DELETION_SCHEDULED" ? <div className="rounded-xl border border-red-200 bg-red-50 p-4"><div className="flex gap-3"><AlertTriangle className="mt-0.5 h-5 w-5 flex-none text-red-700" /><div><p className="font-semibold text-red-950">Schedule permanent deletion</p><p className="mt-1 text-sm leading-6 text-red-800">Access is blocked immediately. {lifecycle.recoveryDays > 0 ? `A ${lifecycle.recoveryDays}-day recovery window starts.` : "No recovery delay configured (immediate deletion eligible)."} Email, mobile and GSTIN stay reserved until finalization.</p></div></div><label className="mt-3 block text-xs font-semibold text-red-900">Type the exact tenant name to confirm<input value={confirmation} onChange={(e) => setConfirmation(e.target.value)} placeholder={tenant.businessName} className="mt-1 h-10 w-full rounded-xl border border-red-300 bg-white px-3 text-sm text-slate-900" /></label><button type="button" disabled={pending || !reasonReady || !confirmationReady} onClick={() => void run("schedule")} className="mt-3 inline-flex h-10 items-center rounded-xl bg-red-700 px-3 text-sm font-semibold text-white disabled:opacity-50"><Trash2 className="mr-2 h-4 w-4" />Schedule permanent deletion</button></div> : null}
            {status === "DELETION_SCHEDULED" && deletionDeadlinePassed ? <div className="rounded-xl border-2 border-red-300 bg-red-50 p-4"><p className="font-bold text-red-950">{lifecycle.recoveryDays === 0 ? "Ready for immediate finalization" : "Recovery window expired"}</p><p className="mt-1 text-sm leading-6 text-red-800">Finalization purges tenant business data, permanently disables the tenant record, and anonymizes/releases reusable owner email, mobile and GSTIN. Subscription/platform audit history is retained.</p><label className="mt-3 block text-xs font-semibold text-red-900">Type the exact tenant name again<input value={confirmation} onChange={(e) => setConfirmation(e.target.value)} placeholder={tenant.businessName} className="mt-1 h-10 w-full rounded-xl border border-red-300 bg-white px-3 text-sm text-slate-900" /></label><button type="button" disabled={pending || !reasonReady || !confirmationReady} onClick={() => void run("finalize")} className="mt-3 inline-flex h-10 items-center rounded-xl bg-red-800 px-3 text-sm font-semibold text-white disabled:opacity-50"><Trash2 className="mr-2 h-4 w-4" />Finalize permanent deletion</button></div> : null}
          </div> : null}
        </div>
      </div>
    </div>
  );
}

function formatDateTime(value?: string | null) { return value ? new Date(value).toLocaleString("en-IN") : "—"; }
