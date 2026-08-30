"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { AlertTriangle, ArrowLeft, CheckCircle2, RefreshCw, Save, ShieldCheck } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import {
  fetchPlanDefinition,
  fetchPlanPublicPreview,
  fetchPlanUsageRuntime,
  savePlanEntitlements,
  savePlanQuotas,
  savePlanUsageRuntime,
  validatePlanPublish,
  type PlanUsageRuntime
} from "@/services/api/usage";
import { usePlatformAdminStore } from "@/store/platform-admin.store";
import { getErrorMessage } from "@/utils/error";

type FeatureRow = { code: string; label?: string; publicLabel?: string; lifecycle?: string; enabled: boolean; description?: string };
type QuotaRow = {
  quotaCode: string;
  limitValue: number | null;
  enforcementEnabled: boolean;
  publicVisible: boolean;
  sortOrder: number;
  measurementType: "GAUGE" | "PERIOD_COUNT";
  resetPolicy: string;
  definition?: { label?: string; publicDisplayUnit?: string; requiredFeature?: string } | null;
};

export default function PlanPolicyPage() {
  const params = useParams<{ planId: string }>();
  const planId = params.planId;
  const admin = usePlatformAdminStore((state) => state.admin);
  const canWrite = admin?.role === "SUPER_ADMIN";
  const [features, setFeatures] = useState<FeatureRow[]>([]);
  const [quotas, setQuotas] = useState<QuotaRow[]>([]);
  const [unknownKeys, setUnknownKeys] = useState<string[]>([]);
  const [subscriberCount, setSubscriberCount] = useState(0);
  const [runtime, setRuntime] = useState<PlanUsageRuntime | null>(null);
  const [reason, setReason] = useState("");
  const [confirmSubscribers, setConfirmSubscribers] = useState(false);
  const [confirmBlocking, setConfirmBlocking] = useState(false);
  const [validation, setValidation] = useState<{ valid: boolean; errors: string[] } | null>(null);
  const [preview, setPreview] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = async () => {
    try {
      setLoading(true); setError(null);
      const [definition, runtimeState] = await Promise.all([fetchPlanDefinition(planId), fetchPlanUsageRuntime()]);
      setFeatures(definition.entitlements.entitlements ?? []);
      setUnknownKeys(definition.entitlements.unknownStoredKeys ?? []);
      setQuotas(definition.quotas.quotas ?? []);
      setSubscriberCount(Math.max(definition.entitlements.subscriptionCount ?? 0, definition.quotas.subscriptionCount ?? 0));
      setRuntime(runtimeState);
    } catch (err) {
      setError(getErrorMessage(err, "Unable to load plan policy."));
    } finally { setLoading(false); }
  };

  useEffect(() => { void load(); }, [planId]);
  const confirmationRequired = subscriberCount > 0;
  const mutationReady = canWrite && reason.trim().length >= 3 && (!confirmationRequired || confirmSubscribers);
  const hardBlockTurningOn = Boolean(runtime?.periodQuotaEnforcementEnabled);

  const featurePayload = useMemo(() => Object.fromEntries(features.map((row) => [row.code, row.enabled])), [features]);
  const quotaPayload = useMemo(() => quotas.map((row, index) => ({
    quotaCode: row.quotaCode,
    limitValue: row.limitValue,
    enforcementEnabled: row.enforcementEnabled,
    publicVisible: row.publicVisible,
    sortOrder: row.sortOrder ?? (index + 1) * 10
  })), [quotas]);

  const saveFeatures = async () => {
    if (!mutationReady) return;
    try { setSaving("features"); setError(null); await savePlanEntitlements(planId, featurePayload, reason.trim(), confirmSubscribers); setNotice("Entitlements saved and audited."); await load(); }
    catch (err) { setError(getErrorMessage(err, "Unable to save entitlements.")); }
    finally { setSaving(null); }
  };
  const saveQuotas = async () => {
    if (!mutationReady) return;
    try { setSaving("quotas"); setError(null); await savePlanQuotas(planId, quotaPayload, reason.trim(), confirmSubscribers); setNotice("Quotas saved and audited."); await load(); }
    catch (err) { setError(getErrorMessage(err, "Unable to save quotas.")); }
    finally { setSaving(null); }
  };
  const checkPublish = async () => {
    try { setSaving("validate"); setError(null); const result = await validatePlanPublish(planId); setValidation(result); setPreview(await fetchPlanPublicPreview(planId)); }
    catch (err) { setError(getErrorMessage(err, "Unable to validate this plan.")); }
    finally { setSaving(null); }
  };
  const saveRuntime = async () => {
    if (!runtime || !canWrite || reason.trim().length < 3) return;
    if (runtime.periodQuotaEnforcementEnabled && !confirmBlocking) {
      setError("Confirm reconciliation and concurrency verification before enabling hard periodic quota blocking.");
      return;
    }
    try { setSaving("runtime"); setError(null); setRuntime(await savePlanUsageRuntime(runtime, reason.trim())); setNotice("Global metering rollout controls saved and audited."); }
    catch (err) { setError(getErrorMessage(err, "Unable to update rollout controls.")); }
    finally { setSaving(null); }
  };

  if (loading) return <div className="space-y-4"><div className="h-12 animate-pulse rounded-xl bg-slate-200" /><div className="h-72 animate-pulse rounded-2xl bg-slate-200" /></div>;

  return <div className="space-y-6">
    <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
      <div><Link href={`/platform-admin/plans/${planId}`} className="inline-flex items-center gap-2 text-sm font-semibold text-slate-500 hover:text-slate-900"><ArrowLeft className="h-4 w-4" />Back to plan</Link><h1 className="mt-3 text-2xl font-bold text-slate-950 sm:text-3xl">Plan policy</h1><p className="mt-1 max-w-3xl text-sm leading-6 text-slate-500">Canonical feature entitlements, operational quotas and staged usage enforcement. Pricing text should describe this policy, not duplicate a second source of truth.</p></div>
      <button type="button" onClick={() => void load()} className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold"><RefreshCw className="mr-2 h-4 w-4" />Refresh</button>
    </div>

    {!canWrite ? <Banner tone="info">Support Admin access is read-only. Super Admin is required to change entitlements, quotas or rollout controls.</Banner> : null}
    {subscriberCount > 0 ? <Banner tone="warning">This plan currently has {subscriberCount} subscribed tenant{subscriberCount === 1 ? "" : "s"}. Policy changes can change what those tenants may use.</Banner> : null}
    {unknownKeys.length ? <Banner tone="danger">Stored non-live/unknown entitlement keys are fail-closed and must be cleaned: {unknownKeys.join(", ")}.</Banner> : null}
    {error ? <Banner tone="danger">{error}</Banner> : null}
    {notice ? <Banner tone="success">{notice}</Banner> : null}

    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <h2 className="text-lg font-bold text-slate-950">Change evidence</h2><p className="mt-1 text-sm text-slate-500">Every write requires a human reason. If subscribers exist, explicitly acknowledge the impact before saving.</p>
      <textarea value={reason} onChange={(event) => setReason(event.target.value)} disabled={!canWrite} placeholder="Why is this plan policy changing?" className="mt-4 min-h-24 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100" />
      {confirmationRequired ? <label className="mt-3 flex items-start gap-3 text-sm text-slate-700"><input type="checkbox" checked={confirmSubscribers} disabled={!canWrite} onChange={(event) => setConfirmSubscribers(event.target.checked)} className="mt-1" /><span>I reviewed the impact on the {subscriberCount} subscribed tenant{subscriberCount === 1 ? "" : "s"} and confirm this policy change.</span></label> : null}
    </section>

    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <div className="flex items-center justify-between gap-3"><div><h2 className="text-lg font-bold text-slate-950">Feature entitlements</h2><p className="mt-1 text-sm text-slate-500">Only registered LIVE feature codes can grant access. Unknown keys remain denied.</p></div><button type="button" disabled={!mutationReady || saving !== null} onClick={() => void saveFeatures()} className="inline-flex min-h-10 items-center rounded-xl bg-slate-950 px-4 text-sm font-semibold text-white disabled:opacity-40"><Save className="mr-2 h-4 w-4" />Save</button></div>
      <div className="mt-5 grid gap-3 md:grid-cols-2">{features.map((row, index) => <label key={row.code} className="flex items-start gap-3 rounded-xl border border-slate-200 p-4"><input type="checkbox" checked={row.enabled} disabled={!canWrite} onChange={(event) => setFeatures((current) => current.map((item, i) => i === index ? { ...item, enabled: event.target.checked } : item))} className="mt-1" /><span><span className="block font-semibold text-slate-900">{row.label ?? row.publicLabel ?? row.code}</span><span className="mt-1 block text-xs text-slate-500">{row.code}{row.lifecycle ? ` · ${row.lifecycle}` : ""}</span>{row.description ? <span className="mt-1 block text-xs leading-5 text-slate-500">{row.description}</span> : null}</span></label>)}</div>
    </section>

    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <div className="flex items-center justify-between gap-3"><div><h2 className="text-lg font-bold text-slate-950">Operational quotas</h2><p className="mt-1 text-sm text-slate-500">Null means Unlimited. Public numerical limits must also be enforceable so marketing and runtime behavior cannot drift.</p></div><button type="button" disabled={!mutationReady || saving !== null} onClick={() => void saveQuotas()} className="inline-flex min-h-10 items-center rounded-xl bg-slate-950 px-4 text-sm font-semibold text-white disabled:opacity-40"><Save className="mr-2 h-4 w-4" />Save</button></div>
      <div className="mt-5 space-y-3">{quotas.map((row, index) => {
        const finitePublic = row.publicVisible && row.limitValue !== null;
        return <div key={row.quotaCode} className="grid gap-4 rounded-xl border border-slate-200 p-4 lg:grid-cols-[1.4fr_0.8fr_0.8fr_0.8fr] lg:items-center"><div><p className="font-semibold text-slate-900">{row.definition?.label ?? row.quotaCode}</p><p className="mt-1 text-xs text-slate-500">{row.quotaCode} · {row.measurementType} · {row.resetPolicy}{row.definition?.requiredFeature ? ` · requires ${row.definition.requiredFeature}` : ""}</p></div><div><label className="text-xs font-semibold uppercase tracking-wide text-slate-500">Limit</label><div className="mt-1 flex items-center gap-2"><input type="number" min={0} disabled={!canWrite || row.limitValue === null} value={row.limitValue ?? 0} onChange={(event) => setQuotas((current) => current.map((item, i) => i === index ? { ...item, limitValue: Math.max(0, Math.trunc(Number(event.target.value) || 0)) } : item))} className="w-28 rounded-lg border border-slate-300 px-2 py-1.5 text-sm disabled:bg-slate-100" /><label className="flex items-center gap-1 text-xs"><input type="checkbox" disabled={!canWrite} checked={row.limitValue === null} onChange={(event) => setQuotas((current) => current.map((item, i) => i === index ? { ...item, limitValue: event.target.checked ? null : 0, enforcementEnabled: event.target.checked ? item.enforcementEnabled : item.enforcementEnabled } : item))} />Unlimited</label></div></div><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={row.publicVisible} disabled={!canWrite} onChange={(event) => setQuotas((current) => current.map((item, i) => i === index ? { ...item, publicVisible: event.target.checked, enforcementEnabled: event.target.checked && item.limitValue !== null ? true : item.enforcementEnabled } : item))} />Public claim</label><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={row.enforcementEnabled} disabled={!canWrite || finitePublic} onChange={(event) => setQuotas((current) => current.map((item, i) => i === index ? { ...item, enforcementEnabled: event.target.checked } : item))} />Enforced</label></div>;
      })}</div>
    </section>

    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center"><div><h2 className="text-lg font-bold text-slate-950">Publish consistency check</h2><p className="mt-1 text-sm text-slate-500">Verifies public quota claims, required features and unknown keys before a plan is presented as authoritative.</p></div><button type="button" disabled={saving !== null || (!canWrite)} onClick={() => void checkPublish()} className="min-h-10 rounded-xl border border-slate-300 px-4 text-sm font-semibold disabled:opacity-40">Validate & preview</button></div>
      {validation ? <div className={`mt-4 rounded-xl border p-4 ${validation.valid ? "border-emerald-200 bg-emerald-50" : "border-red-200 bg-red-50"}`}><div className="flex items-center gap-2 font-semibold">{validation.valid ? <CheckCircle2 className="h-5 w-5 text-emerald-700" /> : <AlertTriangle className="h-5 w-5 text-red-700" />}{validation.valid ? "Policy is internally consistent" : "Policy has publish blockers"}</div>{validation.errors?.length ? <ul className="mt-2 list-disc space-y-1 pl-6 text-sm">{validation.errors.map((item) => <li key={item}>{item}</li>)}</ul> : null}</div> : null}
      {preview ? <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4"><p className="font-semibold text-slate-900">Public preview: {preview.name}</p><p className="mt-2 text-sm text-slate-600">{(preview.features ?? []).map((item: any) => item.label).join(" · ") || "No public feature labels"}</p><div className="mt-3 flex flex-wrap gap-2">{(preview.quotas ?? []).map((item: any) => <span key={item.code} className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-slate-700">{item.label}: {item.limit === null ? "Unlimited" : item.limit} {item.unit ?? ""}</span>)}</div></div> : null}
    </section>

    {runtime ? <section className="rounded-2xl border border-amber-200 bg-amber-50 p-5 sm:p-6"><div className="flex items-center gap-2"><ShieldCheck className="h-5 w-5 text-amber-800" /><h2 className="text-lg font-bold text-slate-950">Global usage rollout controls</h2></div><p className="mt-1 text-sm leading-6 text-slate-600">These switches apply platform-wide. Metering and analytics can run in shadow mode while hard periodic quota blocking remains OFF until reconciliation, race and rollback checks are certified.</p><div className="mt-4 grid gap-3 sm:grid-cols-2">{([
      ["meteringEnabled", "Metering", "Record quota consumption"],
      ["analyticsEnabled", "Usage analytics", "Collect privacy-safe adoption analytics"],
      ["tenantUsagePageEnabled", "Tenant usage page", "Expose My Plan & Usage"],
      ["periodQuotaEnforcementEnabled", "Hard periodic blocking", "Reject new Sales/Production entries at quota"]
    ] as const).map(([key, label, note]) => <label key={key} className="flex items-start gap-3 rounded-xl border border-amber-200 bg-white p-4"><input type="checkbox" checked={runtime[key]} disabled={!canWrite} onChange={(event) => { setRuntime((current) => current ? { ...current, [key]: event.target.checked } : current); if (key === "periodQuotaEnforcementEnabled" && !event.target.checked) setConfirmBlocking(false); }} className="mt-1" /><span><span className="block font-semibold">{label}</span><span className="block text-xs text-slate-500">{note}</span></span></label>)}</div>{hardBlockTurningOn ? <label className="mt-4 flex items-start gap-3 text-sm font-semibold text-amber-950"><input type="checkbox" checked={confirmBlocking} disabled={!canWrite} onChange={(event) => setConfirmBlocking(event.target.checked)} className="mt-1" /><span>I confirm quota reconciliation is clean and concurrent last-unit, rollback, retry and month-rollover tests have passed before enabling BLOCK mode.</span></label> : null}<button type="button" disabled={!canWrite || reason.trim().length < 3 || saving !== null || (hardBlockTurningOn && !confirmBlocking)} onClick={() => void saveRuntime()} className="mt-4 inline-flex min-h-10 items-center rounded-xl bg-amber-900 px-4 text-sm font-semibold text-white disabled:opacity-40"><Save className="mr-2 h-4 w-4" />Save rollout controls</button></section> : null}
  </div>;
}

function Banner({ children, tone }: { children: React.ReactNode; tone: "info" | "warning" | "danger" | "success" }) {
  const classes = tone === "danger" ? "border-red-200 bg-red-50 text-red-800" : tone === "warning" ? "border-amber-200 bg-amber-50 text-amber-900" : tone === "success" ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-blue-200 bg-blue-50 text-blue-800";
  return <div className={`rounded-xl border p-4 text-sm ${classes}`}>{children}</div>;
}
