"use client";

import Link from "next/link";
import { ChevronRight, RefreshCw, ShieldCheck } from "lucide-react";
import { useEffect, useState } from "react";
import { getSaasPlans, type SaasPlan } from "@/modules/platform-admin/api";
import { getErrorMessage } from "@/utils/error";

export default function PlanPoliciesPage() {
  const [plans, setPlans] = useState<SaasPlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    try { setLoading(true); setError(null); setPlans(await getSaasPlans()); }
    catch (err) { setError(getErrorMessage(err, "Unable to load plan policies.")); }
    finally { setLoading(false); }
  };
  useEffect(() => { void load(); }, []);

  return <div className="space-y-6">
    <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end"><div><h1 className="text-2xl font-bold text-slate-950 sm:text-3xl">Plan policies</h1><p className="mt-1 max-w-3xl text-sm leading-6 text-slate-500">Manage the canonical entitlement and quota definition behind each plan. Commercial prices stay versioned separately under Plans.</p></div><button type="button" onClick={() => void load()} disabled={loading} className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold disabled:opacity-50"><RefreshCw className={`mr-2 h-4 w-4 ${loading ? "animate-spin" : ""}`} />Refresh</button></div>
    {error ? <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">{error}</div> : null}
    <div className="rounded-2xl border border-blue-200 bg-blue-50 p-4 text-sm leading-6 text-blue-800"><ShieldCheck className="mr-2 inline h-4 w-4" />Support Admin can inspect policy. Super Admin is required for writes. Active-subscriber changes require an explicit impact confirmation and audit reason.</div>
    {loading && plans.length === 0 ? <div className="grid gap-4 md:grid-cols-2">{[1,2,3,4].map((item) => <div key={item} className="h-36 animate-pulse rounded-2xl bg-slate-200" />)}</div> : <div className="grid gap-4 md:grid-cols-2">{plans.map((plan) => <Link key={plan.id} href={`/platform-admin/plans/${plan.id}/policy`} className="group rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-orange-300 hover:shadow-md"><div className="flex items-start justify-between gap-4"><div><div className="flex flex-wrap items-center gap-2"><h2 className="font-bold text-slate-950">{plan.name}</h2><span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600">{plan.code}</span><span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${plan.status === "ACTIVE" ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>{plan.status}</span></div><p className="mt-2 text-sm text-slate-500">{plan.subscriptionCount} subscribed tenant{plan.subscriptionCount === 1 ? "" : "s"} · {plan.isPublic ? "Public" : "Internal"}</p><p className="mt-1 text-xs text-slate-400">Feature access, plants/users and periodic Sales/Production allowances</p></div><ChevronRight className="mt-1 h-5 w-5 text-slate-400 transition group-hover:translate-x-1 group-hover:text-orange-600" /></div></Link>)}</div>}
  </div>;
}
