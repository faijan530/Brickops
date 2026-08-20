"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";
import { Clock3, IndianRupee, LockKeyhole, Plus } from "lucide-react";
import { PublicPlanFeatureEditor } from "@/components/platform-admin/PublicPlanFeatureEditor";
import {
  createSaasPriceVersion,
  getSaasPlans,
  updateSaasPlan,
  type SaasPlan,
  type SaasPriceVersion
} from "@/modules/platform-admin/api";
import { usePlatformAdminStore } from "@/store/platform-admin.store";
import { getErrorMessage } from "@/utils/error";

const featureKeys = ["advancedReports", "exports", "offlinePwa", "notifications", "transport"] as const;

type FormState = {
  name: string;
  trialDays: string;
  maxPlants: string;
  maxUsers: string;
  isPublic: boolean;
  sortOrder: string;
  features: Record<string, boolean>;
  reason: string;
};

type PriceForm = {
  billingCycle: SaasPriceVersion["billingCycle"];
  amount: string;
  currency: string;
  reason: string;
};

export default function EditSaasPlanPage() {
  const { planId } = useParams<{ planId: string }>();
  const admin = usePlatformAdminStore((state) => state.admin);
  const [plan, setPlan] = useState<SaasPlan | null>(null);
  const [form, setForm] = useState<FormState | null>(null);
  const [priceForm, setPriceForm] = useState<PriceForm>({ billingCycle: "MONTHLY", amount: "", currency: "INR", reason: "New pricing version" });
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const load = async () => {
    const rows = await getSaasPlans();
    const selected = rows.find((row) => row.id === planId) ?? null;
    if (!selected) throw new Error("Plan not found");
    setPlan(selected);
    setForm({
      name: selected.name,
      trialDays: String(selected.trialDays),
      maxPlants: selected.maxPlants === null ? "" : String(selected.maxPlants),
      maxUsers: selected.maxUsers === null ? "" : String(selected.maxUsers),
      isPublic: selected.isPublic,
      sortOrder: String(selected.sortOrder),
      features: { ...selected.features },
      reason: "Updated from platform administration"
    });
  };

  useEffect(() => {
    void load().catch((err) => setError(getErrorMessage(err, "Unable to load this plan.")));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [planId]);

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (!form || !plan) return;
    setPending(true);
    setError(null);
    setSuccess(null);
    try {
      await updateSaasPlan(plan.id, {
        name: form.name,
        trialDays: Number(form.trialDays),
        maxPlants: form.maxPlants ? Number(form.maxPlants) : null,
        maxUsers: form.maxUsers ? Number(form.maxUsers) : null,
        features: form.features,
        isPublic: form.isPublic,
        sortOrder: Number(form.sortOrder),
        reason: form.reason
      });
      await load();
      setSuccess("Plan configuration saved.");
    } catch (err) {
      setError(getErrorMessage(err, "Unable to update plan."));
    } finally {
      setPending(false);
    }
  };

  const addPrice = async (event: FormEvent) => {
    event.preventDefault();
    if (!plan || plan.code === "FREE") return;
    setPending(true);
    setError(null);
    setSuccess(null);
    try {
      await createSaasPriceVersion(plan.id, {
        billingCycle: priceForm.billingCycle,
        amount: Number(priceForm.amount),
        currency: priceForm.currency,
        reason: priceForm.reason
      });
      await load();
      setPriceForm((current) => ({ ...current, amount: "", reason: "New pricing version" }));
      setSuccess(`${priceForm.billingCycle.toLowerCase()} price version activated for new billing activity.`);
    } catch (err) {
      setError(getErrorMessage(err, "Unable to create price version."));
    } finally {
      setPending(false);
    }
  };

  if (admin?.role !== "SUPER_ADMIN") {
    return <div className="rounded-2xl border border-blue-200 bg-blue-50 p-5 text-blue-800">Support Admin has read-only plan access.</div>;
  }
  if (error && !form) return <div className="rounded-2xl border border-red-200 bg-red-50 p-5 text-red-700">{error}</div>;
  if (!form || !plan) return <div className="h-52 animate-pulse rounded-2xl bg-slate-200" />;
  if (plan.code === "LEGACY") {
    return (
      <div className="space-y-4">
        <Link href="/platform-admin/plans" className="text-sm font-semibold text-orange-700">← Back to plans</Link>
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <h1 className="text-xl font-bold">Legacy plan is protected</h1>
          <p className="mt-2 text-sm text-slate-500">The migration plan is intentionally not editable because it protects grandfathered live tenants.</p>
        </div>
      </div>
    );
  }

  const activePrices = plan.prices.filter((price) => !price.validTo);

  return (
    <div className="space-y-6">
      <div>
        <Link href="/platform-admin/plans" className="text-sm font-semibold text-orange-700">← Back to plans</Link>
        <h1 className="mt-3 text-2xl font-bold sm:text-3xl">Manage {plan.name}</h1>
        <p className="mt-1 text-sm text-slate-500">Plan code <strong>{plan.code}</strong> is immutable. Catalog settings and billing prices are managed separately.</p>
      </div>

      <div className="flex gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-amber-900">
        <span className="flex h-10 w-10 flex-none items-center justify-center rounded-xl bg-white ring-1 ring-amber-200"><LockKeyhole className="h-5 w-5" /></span>
        <div>
          <p className="font-semibold">{plan.code === "FREE" ? "FREE pricing is fixed at ₹0." : "Billing prices are versioned, never overwritten."}</p>
          <p className="mt-1 text-sm leading-6 text-amber-800">
            {plan.code === "FREE"
              ? "The FREE plan never requires a payment method and does not need additional price versions. You can still manage its limits, visibility and feature entitlements below."
              : "Adding a new monthly or yearly price closes the previous active price for that cycle and makes the new version authoritative for new checkouts and plan changes. Existing invoices, subscriptions and historical price records remain unchanged."}
          </p>
        </div>
      </div>

      {error ? <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div> : null}
      {success ? <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700">{success}</div> : null}

      <form onSubmit={save} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-start justify-between gap-3"><div><h2 className="font-semibold text-slate-900">Plan configuration</h2><p className="mt-1 text-xs text-slate-500">Entitlement and catalogue changes may affect existing tenants immediately.</p></div><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${plan.status === "ACTIVE" ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>{plan.status === "ACTIVE" ? "Active" : "Disabled"}</span></div>
        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Field label="Name" value={form.name} onChange={(value) => setForm({ ...form, name: value })} required />
          <Field label="Trial days" type="number" value={form.trialDays} onChange={(value) => setForm({ ...form, trialDays: value })} />
          <Field label="Sort order" type="number" value={form.sortOrder} onChange={(value) => setForm({ ...form, sortOrder: value })} />
          <Field label="Max plants (blank = unlimited)" type="number" value={form.maxPlants} onChange={(value) => setForm({ ...form, maxPlants: value })} />
          <Field label="Max users (blank = unlimited)" type="number" value={form.maxUsers} onChange={(value) => setForm({ ...form, maxUsers: value })} />
          <label className="flex items-center gap-2 pt-7 text-sm font-medium"><input type="checkbox" checked={form.isPublic} onChange={(e) => setForm({ ...form, isPublic: e.target.checked })} />Visible on public plan catalogue</label>
        </div>

        <div className="mt-5">
          <p className="text-sm font-semibold">Feature entitlements</p>
          <p className="mt-1 text-xs leading-5 text-slate-500">These flags control application capabilities. They are intentionally separate from the customer-facing feature bullets shown on the public website.</p>
          <div className="mt-3 flex flex-wrap gap-4">
            {featureKeys.map((feature) => (
              <label key={feature} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.features[feature] === true} onChange={(e) => setForm({ ...form, features: { ...form.features, [feature]: e.target.checked } })} />{feature}</label>
            ))}
          </div>
        </div>

        <label className="mt-5 block text-sm font-medium">Audit reason<input required minLength={3} value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} className="mt-1 h-11 w-full rounded-xl border border-slate-300 px-3" /></label>
        <button disabled={pending} className="mt-5 rounded-xl bg-slate-950 px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60">{pending ? "Saving..." : "Save configuration"}</button>
      </form>

      <PublicPlanFeatureEditor planId={plan.id} />

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div><h2 className="font-semibold text-slate-900">Current pricing</h2><p className="mt-1 text-xs text-slate-500">These active versions are used for new billing activity. Provider plans are provisioned securely when needed.</p></div>
          <span className="text-xs font-medium text-slate-500">{plan.priceVersionCount} total price version{plan.priceVersionCount === 1 ? "" : "s"}</span>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {activePrices.length ? activePrices.map((price) => <PriceCard key={price.id} price={price} />) : <div className="rounded-xl border border-dashed border-slate-300 p-4 text-sm text-slate-500">No active price version.</div>}
        </div>

        {plan.code === "FREE" ? (
          <div className="mt-5 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm leading-6 text-emerald-800">FREE is intentionally fixed at ₹0. There is no price-change action for this plan.</div>
        ) : (
          <form onSubmit={addPrice} className="mt-5 rounded-2xl bg-slate-50 p-4">
            <div className="flex items-center gap-2"><Plus className="h-4 w-4 text-orange-700" /><h3 className="text-sm font-semibold">Activate a new price version</h3></div>
            <p className="mt-1 text-xs leading-5 text-slate-500">This is immediate. The previous active price for the selected cycle becomes historical; existing customers are not repriced automatically.</p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <label className="text-sm font-medium">Billing cycle<select value={priceForm.billingCycle} onChange={(e) => setPriceForm({ ...priceForm, billingCycle: e.target.value as SaasPriceVersion["billingCycle"] })} className="mt-1 h-11 w-full rounded-xl border border-slate-300 bg-white px-3"><option>MONTHLY</option><option>YEARLY</option><option>CUSTOM</option></select></label>
              <Field label="Amount" type="number" value={priceForm.amount} onChange={(value) => setPriceForm({ ...priceForm, amount: value })} required />
              <Field label="Currency" value={priceForm.currency} onChange={(value) => setPriceForm({ ...priceForm, currency: value.toUpperCase() })} required />
              <Field label="Audit reason" value={priceForm.reason} onChange={(value) => setPriceForm({ ...priceForm, reason: value })} required />
            </div>
            <button disabled={pending || priceForm.amount === "" || priceForm.reason.trim().length < 3} className="mt-4 inline-flex items-center gap-2 rounded-xl bg-orange-600 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50"><IndianRupee className="h-4 w-4" />{pending ? "Saving..." : "Create price version"}</button>
          </form>
        )}
      </section>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 px-5 py-4"><h2 className="font-semibold text-slate-900">Price history</h2><p className="mt-1 text-xs text-slate-500">Immutable billing evidence. Historical versions are never edited or deleted individually.</p></div>
        {plan.prices.length ? (
          <div className="overflow-x-auto"><table className="min-w-full text-sm"><thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500"><tr><th className="px-4 py-3">Version</th><th className="px-4 py-3">Cycle</th><th className="px-4 py-3">Amount</th><th className="px-4 py-3">Effective</th><th className="px-4 py-3">Provider</th><th className="px-4 py-3">State</th></tr></thead><tbody className="divide-y divide-slate-100">{plan.prices.map((price) => <tr key={price.id}><td className="px-4 py-3 font-medium">v{price.version}</td><td className="px-4 py-3">{price.billingCycle}</td><td className="px-4 py-3">{money(price.amount, price.currency)}</td><td className="px-4 py-3 text-slate-500">{formatDate(price.validFrom)}</td><td className="px-4 py-3 text-slate-500">{price.providerPlanId ? `${price.provider ?? "Provider"} mapped` : "Not provisioned"}</td><td className="px-4 py-3"><span className={`rounded-full px-2 py-1 text-xs font-semibold ${price.validTo ? "bg-slate-100 text-slate-500" : "bg-emerald-50 text-emerald-700"}`}>{price.validTo ? "Historical" : "Active"}</span></td></tr>)}</tbody></table></div>
        ) : <div className="p-6 text-sm text-slate-500">No price history yet.</div>}
      </section>
    </div>
  );
}

function PriceCard({ price }: { price: SaasPriceVersion }) {
  return <div className="rounded-2xl border border-slate-200 p-4"><div className="flex items-center justify-between"><span className="text-xs font-semibold uppercase tracking-wide text-slate-500">{price.billingCycle}</span><span className="rounded-full bg-emerald-50 px-2 py-1 text-xs font-semibold text-emerald-700">v{price.version}</span></div><p className="mt-3 text-2xl font-bold text-slate-900">{money(price.amount, price.currency)}</p><p className="mt-2 flex items-center gap-1.5 text-xs text-slate-500"><Clock3 className="h-3.5 w-3.5" />Since {formatDate(price.validFrom)}</p></div>;
}

function money(value: number, currency: string) {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency, maximumFractionDigits: 0 }).format(value);
}

function formatDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", day: "2-digit", month: "short", year: "numeric" }).format(date);
}

function Field({ label, value, onChange, type = "text", required, disabled }: { label: string; value: string; onChange: (value: string) => void; type?: string; required?: boolean; disabled?: boolean }) {
  return <label className={`text-sm font-medium ${disabled ? "text-slate-400" : ""}`}>{label}<input required={required} disabled={disabled} type={type} value={value} onChange={(e) => onChange(e.target.value)} className="mt-1 h-11 w-full rounded-xl border border-slate-300 bg-white px-3 disabled:cursor-not-allowed disabled:bg-slate-100" /></label>;
}
