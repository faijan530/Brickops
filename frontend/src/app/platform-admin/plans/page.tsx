"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import { Pencil, Power, ShieldCheck, Trash2, X } from "lucide-react";
import {
  createSaasPlan,
  deleteSaasPlan,
  getSaasPlans,
  setSaasPlanStatus,
  type SaasPlan,
  type SaasPriceVersion
} from "@/modules/platform-admin/api";
import { usePlatformAdminStore } from "@/store/platform-admin.store";
import { getErrorMessage } from "@/utils/error";

const defaultFeatures = {
  advancedReports: true,
  exports: true,
  offlinePwa: true,
  notifications: true,
  transport: false
};
const protectedPlanCodes = new Set(["FREE", "LEGACY"]);

export default function PlatformPlansPage() {
  const admin = usePlatformAdminStore((state) => state.admin);
  const canMutate = admin?.role === "SUPER_ADMIN";
  const [plans, setPlans] = useState<SaasPlan[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [deletePlan, setDeletePlan] = useState<SaasPlan | null>(null);
  const [deleteReason, setDeleteReason] = useState("");
  const [deleteCode, setDeleteCode] = useState("");
  const [form, setForm] = useState({
    code: "",
    name: "",
    billingCycle: "MONTHLY" as SaasPlan["billingCycle"],
    price: "",
    currency: "INR",
    trialDays: "0",
    maxPlants: "",
    maxUsers: "",
    isPublic: false,
    ...defaultFeatures
  });

  const load = async () => {
    try {
      setPlans(await getSaasPlans());
    } catch (err) {
      setError(getErrorMessage(err, "Unable to load SaaS plans."));
    }
  };

  useEffect(() => { void load(); }, []);

  const create = async (event: FormEvent) => {
    event.preventDefault();
    const code = form.code.trim().toUpperCase();
    if (protectedPlanCodes.has(code)) {
      setError(`${code} is a reserved historical plan code and cannot be created.`);
      return;
    }
    setPending(true);
    setError(null);
    try {
      await createSaasPlan({
        code,
        name: form.name,
        billingCycle: form.billingCycle,
        price: Number(form.price),
        currency: form.currency,
        trialDays: Number(form.trialDays),
        maxPlants: form.maxPlants ? Number(form.maxPlants) : null,
        maxUsers: form.maxUsers ? Number(form.maxUsers) : null,
        features: {
          advancedReports: form.advancedReports,
          exports: form.exports,
          offlinePwa: form.offlinePwa,
          notifications: form.notifications,
          transport: form.transport
        },
        isPublic: form.isPublic,
        sortOrder: 100,
        reason: "Created from platform administration"
      });
      setForm({
        code: "",
        name: "",
        billingCycle: "MONTHLY",
        price: "",
        currency: "INR",
        trialDays: "0",
        maxPlants: "",
        maxUsers: "",
        isPublic: false,
        ...defaultFeatures
      });
      await load();
    } catch (err) {
      setError(getErrorMessage(err, "Unable to create plan."));
    } finally {
      setPending(false);
    }
  };

  const toggle = async (plan: SaasPlan) => {
    if (!plan.statusEditable) return;
    setPending(true);
    setError(null);
    try {
      const activate = plan.status !== "ACTIVE";
      await setSaasPlanStatus(
        plan.id,
        activate,
        `${activate ? "Activated" : "Disabled"} from platform administration`
      );
      await load();
    } catch (err) {
      setError(getErrorMessage(err, "Unable to update plan status."));
    } finally {
      setPending(false);
    }
  };

  const remove = async (event: FormEvent) => {
    event.preventDefault();
    if (!deletePlan || protectedPlanCodes.has(deletePlan.code) || deleteCode.trim() !== deletePlan.code || deleteReason.trim().length < 3) return;
    setPending(true);
    setError(null);
    try {
      await deleteSaasPlan(deletePlan.id, deleteReason.trim());
      setDeletePlan(null);
      setDeleteReason("");
      setDeleteCode("");
      await load();
    } catch (err) {
      setError(getErrorMessage(err, "Unable to delete plan."));
    } finally {
      setPending(false);
    }
  };

  const openDelete = (plan: SaasPlan) => {
    if (protectedPlanCodes.has(plan.code)) return;
    setDeletePlan(plan);
    setDeleteReason("");
    setDeleteCode("");
    setError(null);
  };

  const closeDelete = () => {
    if (pending) return;
    setDeletePlan(null);
    setDeleteReason("");
    setDeleteCode("");
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold sm:text-3xl">SaaS plans</h1>
        <p className="mt-1 text-sm text-slate-500">Server-authoritative pricing, trial duration, quotas, feature entitlements and public visibility.</p>
        <p className="mt-2 max-w-4xl text-sm leading-6 text-slate-600">
          Set <strong>Trial days</strong> per plan; 0 means payment is required before operational access. Changing trial days affects new trial grants only, because each started trial keeps its stored start and end timestamps. Disable a paid plan to stop new sales without disturbing billing history. LEGACY remains protected. FREE can be kept editable only when the backend free-plan flag is enabled.
        </p>
      </div>

      {error ? <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div> : null}

      {canMutate ? (
        <form onSubmit={create} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="font-semibold">Create paid plan</h2>
          <p className="mt-1 text-xs text-slate-500">Use a stable paid-tier code. FREE and LEGACY are reserved codes for the existing plan records. The first price becomes price version 1; future price changes are added as new versions.</p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Input label="Code" value={form.code} onChange={(value) => setForm({ ...form, code: value.toUpperCase() })} required />
            <Input label="Name" value={form.name} onChange={(value) => setForm({ ...form, name: value })} required />
            <label className="text-sm font-medium">Initial billing cycle<select value={form.billingCycle} onChange={(e) => setForm({ ...form, billingCycle: e.target.value as SaasPlan["billingCycle"] })} className="mt-1 h-11 w-full rounded-xl border border-slate-300 px-3"><option>MONTHLY</option><option>YEARLY</option><option>CUSTOM</option></select></label>
            <Input label="Initial price (₹)" type="number" min="0" value={form.price} onChange={(value) => setForm({ ...form, price: value })} required />
            <Input label="Trial days (0 = no trial)" type="number" min="0" max="365" value={form.trialDays} onChange={(value) => setForm({ ...form, trialDays: value })} />
            <Input label="Max plants (blank = unlimited)" type="number" min="1" value={form.maxPlants} onChange={(value) => setForm({ ...form, maxPlants: value })} />
            <Input label="Max users (blank = unlimited)" type="number" min="1" value={form.maxUsers} onChange={(value) => setForm({ ...form, maxUsers: value })} />
            <label className="flex items-center gap-2 pt-7 text-sm"><input type="checkbox" checked={form.isPublic} onChange={(e) => setForm({ ...form, isPublic: e.target.checked })} />Public plan</label>
          </div>
          <p className="mt-2 text-xs text-slate-500">Trial duration must be between 0 and 365 days. Server validation remains authoritative.</p>
          <div className="mt-4 flex flex-wrap gap-4">
            {Object.keys(defaultFeatures).map((feature) => (
              <label key={feature} className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={Boolean(form[feature as keyof typeof defaultFeatures])} onChange={(e) => setForm({ ...form, [feature]: e.target.checked })} />{feature}
              </label>
            ))}
          </div>
          <button disabled={pending} className="mt-5 rounded-xl bg-slate-950 px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60">{pending ? "Saving..." : "Create plan"}</button>
        </form>
      ) : (
        <div className="rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-700">Support Admin has read-only access to plan configuration.</div>
      )}

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {plans.map((plan) => {
          const historicalFree = plan.code === "FREE" && !plan.editable;
          const hasBillingHistory = plan.subscriptionCount > 0
            || plan.checkoutCount > 0
            || plan.changeRequestCount > 0
            || plan.providerMappedPriceCount > 0;
          const canEdit = canMutate && plan.editable;
          const canToggle = canMutate && plan.statusEditable;
          const canDelete = canMutate && plan.deletable;
          const activePrices = plan.prices.filter((price) => !price.validTo);
          const stateLabel = historicalFree ? "Historical" : plan.status === "ACTIVE" ? "Active" : "Disabled";
          return (
            <article key={plan.id} className="flex min-h-[360px] flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-orange-700">{plan.code}</p>
                  <h2 className="mt-1 text-lg font-bold">{plan.name}</h2>
                </div>
                <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${historicalFree ? "bg-amber-50 text-amber-700" : plan.status === "ACTIVE" ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>{stateLabel}</span>
              </div>

              <div className="mt-4 space-y-1.5">
                {activePrices.length ? activePrices.map((price) => <ActivePrice key={price.id} price={price} />) : <p className="text-sm font-medium text-slate-500">No active price version</p>}
              </div>

              <div className="mt-4 grid grid-cols-2 gap-2 text-sm text-slate-600">
                <span>Plants: {plan.maxPlants ?? "Unlimited"}</span>
                <span>Users: {plan.maxUsers ?? "Unlimited"}</span>
                <span>Trial: {historicalFree ? "Not assignable" : `${plan.trialDays} days`}</span>
                <span>{historicalFree ? "Historical only" : plan.isPublic ? "Public" : "Internal"}</span>
                <span>Subscriptions: {plan.subscriptionCount}</span>
                <span>Price versions: {plan.priceVersionCount}</span>
              </div>

              <div className="mt-4 flex flex-wrap gap-1.5">
                {Object.entries(plan.features).filter(([, enabled]) => enabled).map(([feature]) => <span key={feature} className="rounded-full bg-slate-100 px-2 py-1 text-xs text-slate-600">{feature}</span>)}
              </div>

              {historicalFree ? (
                <div className="mt-4 flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-xs leading-5 text-amber-800"><ShieldCheck className="mt-0.5 h-4 w-4 flex-none" />Historical FREE is retained only so old subscription records remain valid. It cannot be edited, activated, published, assigned or deleted unless the backend free-plan flag is turned on.</div>
              ) : plan.code === "LEGACY" ? (
                <div className="mt-4 flex items-start gap-2 rounded-xl bg-slate-50 p-3 text-xs leading-5 text-slate-600"><ShieldCheck className="mt-0.5 h-4 w-4 flex-none" />Legacy migration plan is protected for grandfathered tenants and cannot be assigned as a new paid plan.</div>
              ) : hasBillingHistory ? (
                <div className="mt-4 flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-xs leading-5 text-amber-800"><ShieldCheck className="mt-0.5 h-4 w-4 flex-none" />Billing or subscription history exists. Keep historical prices immutable; this plan can be disabled but cannot be hard-deleted.</div>
              ) : plan.status === "ACTIVE" ? (
                <div className="mt-4 flex items-start gap-2 rounded-xl bg-blue-50 p-3 text-xs leading-5 text-blue-800"><ShieldCheck className="mt-0.5 h-4 w-4 flex-none" />Unused paid plan. Disable it first if you need to permanently remove it.</div>
              ) : null}

              <div className="mt-auto flex flex-wrap items-center gap-2 border-t border-slate-100 pt-5">
                {canEdit ? (
                  <Link href={`/platform-admin/plans/${plan.id}`} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"><Pencil className="h-4 w-4" />Edit</Link>
                ) : null}
                {canToggle ? (
                  <button disabled={pending} onClick={() => void toggle(plan)} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-3 py-2 text-sm font-semibold text-orange-700 hover:bg-orange-50 disabled:cursor-not-allowed disabled:text-slate-300"><Power className="h-4 w-4" />{plan.status === "ACTIVE" ? "Disable" : "Activate"}</button>
                ) : null}
                {canDelete ? (
                  <button disabled={pending} onClick={() => openDelete(plan)} className="ml-auto inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-semibold text-red-700 hover:bg-red-50"><Trash2 className="h-4 w-4" />Delete</button>
                ) : null}
                {historicalFree ? <span className="text-xs font-semibold text-slate-400">Protected record</span> : null}
              </div>
            </article>
          );
        })}
      </div>

      {deletePlan ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <button aria-label="Close delete plan dialog" onClick={closeDelete} className="absolute inset-0 bg-slate-950/50" />
          <form onSubmit={remove} className="relative z-10 w-full max-w-lg rounded-2xl bg-white p-5 shadow-2xl">
            <button type="button" aria-label="Close" onClick={closeDelete} className="absolute right-4 top-4 rounded-lg p-2 text-slate-400 hover:bg-slate-100"><X className="h-5 w-5" /></button>
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-red-50 text-red-700"><Trash2 className="h-5 w-5" /></div>
            <h2 className="mt-4 text-xl font-bold text-slate-900">Delete unused plan?</h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">This permanently deletes <strong>{deletePlan.name}</strong>. BrickOps permits this only for a disabled paid plan with no subscription, checkout, provider, invoice or plan-change history. Protected historical plans can never be deleted.</p>
            <label className="mt-5 block text-sm font-medium">Audit reason<input required minLength={3} maxLength={500} value={deleteReason} onChange={(e) => setDeleteReason(e.target.value)} placeholder="Why is this unused plan being removed?" className="mt-1 h-11 w-full rounded-xl border border-slate-300 px-3" /></label>
            <label className="mt-4 block text-sm font-medium">Type <strong>{deletePlan.code}</strong> to confirm<input required value={deleteCode} onChange={(e) => setDeleteCode(e.target.value)} className="mt-1 h-11 w-full rounded-xl border border-slate-300 px-3" /></label>
            <div className="mt-6 flex justify-end gap-3">
              <button type="button" disabled={pending} onClick={closeDelete} className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700">Cancel</button>
              <button disabled={pending || deleteCode.trim() !== deletePlan.code || deleteReason.trim().length < 3} className="rounded-xl bg-red-700 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-40">{pending ? "Deleting..." : "Delete plan"}</button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
}

function ActivePrice({ price }: { price: SaasPriceVersion }) {
  const amount = new Intl.NumberFormat("en-IN", { style: "currency", currency: price.currency, maximumFractionDigits: 0 }).format(price.amount);
  const cycle = price.billingCycle === "MONTHLY" ? "month" : price.billingCycle === "YEARLY" ? "year" : "custom";
  return <div className="flex items-baseline justify-between gap-3"><p className="text-2xl font-bold text-slate-900">{amount}<span className="ml-1 text-sm font-normal text-slate-400">/ {cycle}</span></p><span className="rounded-full bg-emerald-50 px-2 py-1 text-xs font-semibold text-emerald-700">v{price.version}</span></div>;
}

function Input({ label, value, onChange, type = "text", required, min, max }: { label: string; value: string; onChange: (value: string) => void; type?: string; required?: boolean; min?: string; max?: string }) {
  return <label className="text-sm font-medium">{label}<input required={required} min={min} max={max} type={type} value={value} onChange={(e) => onChange(e.target.value)} className="mt-1 h-11 w-full rounded-xl border border-slate-300 px-3" /></label>;
}
