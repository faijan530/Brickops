"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";
import { LockKeyhole } from "lucide-react";
import { getSaasPlans, updateSaasPlan, type SaasPlan } from "@/modules/platform-admin/api";
import { usePlatformAdminStore } from "@/store/platform-admin.store";
import { getErrorMessage } from "@/utils/error";

const featureKeys = ["advancedReports", "exports", "offlinePwa", "notifications", "transport"] as const;

type FormState = {
  name: string;
  billingCycle: SaasPlan["billingCycle"];
  price: string;
  currency: string;
  trialDays: string;
  maxPlants: string;
  maxUsers: string;
  isPublic: boolean;
  sortOrder: string;
  features: Record<string, boolean>;
  reason: string;
};

export default function EditSaasPlanPage() {
  const { planId } = useParams<{ planId: string }>();
  const router = useRouter();
  const admin = usePlatformAdminStore((state) => state.admin);
  const [plan, setPlan] = useState<SaasPlan | null>(null);
  const [form, setForm] = useState<FormState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    void getSaasPlans()
      .then((rows) => {
        const selected = rows.find((row) => row.id === planId) ?? null;
        if (!selected) throw new Error("Plan not found");
        setPlan(selected);
        setForm({
          name: selected.name,
          billingCycle: selected.billingCycle,
          price: String(selected.price),
          currency: selected.currency,
          trialDays: String(selected.trialDays),
          maxPlants: selected.maxPlants === null ? "" : String(selected.maxPlants),
          maxUsers: selected.maxUsers === null ? "" : String(selected.maxUsers),
          isPublic: selected.isPublic,
          sortOrder: String(selected.sortOrder),
          features: { ...selected.features },
          reason: "Updated from platform administration"
        });
      })
      .catch((err) => setError(getErrorMessage(err, "Unable to load this plan.")));
  }, [planId]);

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (!form || !plan) return;
    const commercialLocked = (plan.subscriptionCount ?? 0) > 0;
    setPending(true);
    setError(null);
    try {
      await updateSaasPlan(plan.id, {
        name: form.name,
        ...(!commercialLocked ? {
          billingCycle: form.billingCycle,
          price: Number(form.price),
          currency: form.currency
        } : {}),
        trialDays: Number(form.trialDays),
        maxPlants: form.maxPlants ? Number(form.maxPlants) : null,
        maxUsers: form.maxUsers ? Number(form.maxUsers) : null,
        features: form.features,
        isPublic: form.isPublic,
        sortOrder: Number(form.sortOrder),
        reason: form.reason
      });
      router.replace("/platform-admin/plans");
    } catch (err) {
      setError(getErrorMessage(err, "Unable to update plan."));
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

  const commercialLocked = (plan.subscriptionCount ?? 0) > 0;

  return (
    <div className="space-y-5">
      <div>
        <Link href="/platform-admin/plans" className="text-sm font-semibold text-orange-700">← Back to plans</Link>
        <h1 className="mt-3 text-2xl font-bold sm:text-3xl">Edit {plan.name}</h1>
        <p className="mt-1 text-sm text-slate-500">Plan code <strong>{plan.code}</strong> is immutable. Limits and feature entitlement changes can affect existing tenants immediately.</p>
      </div>

      {commercialLocked ? (
        <div className="flex gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-amber-900">
          <span className="flex h-10 w-10 flex-none items-center justify-center rounded-xl bg-white ring-1 ring-amber-200"><LockKeyhole className="h-5 w-5" /></span>
          <div>
            <p className="font-semibold">Commercial terms are locked.</p>
            <p className="mt-1 text-sm leading-6 text-amber-800">This plan has {plan.subscriptionCount} subscription{plan.subscriptionCount === 1 ? "" : "s"}. Price, currency and billing cycle cannot be changed because they are part of billing history. Create a new plan for new pricing, then disable this plan for new sales.</p>
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border border-blue-200 bg-blue-50 p-4 text-sm leading-6 text-blue-800">This plan has never been used. Commercial terms may still be corrected before the first subscription is attached.</div>
      )}

      {error ? <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div> : null}

      <form onSubmit={save} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Field label="Name" value={form.name} onChange={(value) => setForm({ ...form, name: value })} required />
          <label className={`text-sm font-medium ${commercialLocked ? "text-slate-400" : ""}`}>Billing cycle<select disabled={commercialLocked} value={form.billingCycle} onChange={(e) => setForm({ ...form, billingCycle: e.target.value as SaasPlan["billingCycle"] })} className="mt-1 h-11 w-full rounded-xl border border-slate-300 px-3 disabled:cursor-not-allowed disabled:bg-slate-100"><option>MONTHLY</option><option>YEARLY</option><option>CUSTOM</option></select></label>
          <Field label="Price" type="number" value={form.price} onChange={(value) => setForm({ ...form, price: value })} required disabled={commercialLocked} />
          <Field label="Currency" value={form.currency} onChange={(value) => setForm({ ...form, currency: value.toUpperCase() })} required disabled={commercialLocked} />
          <Field label="Trial days" type="number" value={form.trialDays} onChange={(value) => setForm({ ...form, trialDays: value })} />
          <Field label="Sort order" type="number" value={form.sortOrder} onChange={(value) => setForm({ ...form, sortOrder: value })} />
          <Field label="Max plants (blank = unlimited)" type="number" value={form.maxPlants} onChange={(value) => setForm({ ...form, maxPlants: value })} />
          <Field label="Max users (blank = unlimited)" type="number" value={form.maxUsers} onChange={(value) => setForm({ ...form, maxUsers: value })} />
          <label className="flex items-center gap-2 pt-7 text-sm font-medium"><input type="checkbox" checked={form.isPublic} onChange={(e) => setForm({ ...form, isPublic: e.target.checked })} />Visible on public plan catalogue</label>
        </div>

        <div className="mt-5">
          <p className="text-sm font-semibold">Feature entitlements</p>
          <p className="mt-1 text-xs text-slate-500">Changes here are entitlement changes, not historical billing changes.</p>
          <div className="mt-3 flex flex-wrap gap-4">
            {featureKeys.map((feature) => (
              <label key={feature} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.features[feature] === true} onChange={(e) => setForm({ ...form, features: { ...form.features, [feature]: e.target.checked } })} />{feature}</label>
            ))}
          </div>
        </div>

        <label className="mt-5 block text-sm font-medium">Audit reason<input required minLength={3} value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} className="mt-1 h-11 w-full rounded-xl border border-slate-300 px-3" /></label>
        <div className="mt-6 flex gap-3">
          <button disabled={pending} className="rounded-xl bg-slate-950 px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60">{pending ? "Saving..." : "Save plan"}</button>
          <Link href="/platform-admin/plans" className="rounded-xl border border-slate-300 px-5 py-2.5 text-sm font-semibold text-slate-700">Cancel</Link>
        </div>
      </form>
    </div>
  );
}

function Field({ label, value, onChange, type = "text", required, disabled }: { label: string; value: string; onChange: (value: string) => void; type?: string; required?: boolean; disabled?: boolean }) {
  return <label className={`text-sm font-medium ${disabled ? "text-slate-400" : ""}`}>{label}<input required={required} disabled={disabled} type={type} value={value} onChange={(e) => onChange(e.target.value)} className="mt-1 h-11 w-full rounded-xl border border-slate-300 px-3 disabled:cursor-not-allowed disabled:bg-slate-100" /></label>;
}
