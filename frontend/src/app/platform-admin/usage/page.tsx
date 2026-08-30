"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Activity, AlertTriangle, Building2, Gauge, RefreshCw, Users } from "lucide-react";
import { fetchPlatformTenantUsage, fetchPlatformUsageOverview } from "@/services/api/usage";
import { getErrorMessage } from "@/utils/error";

export default function PlatformUsagePage() {
  const [period, setPeriod] = useState("30D");
  const [search, setSearch] = useState("");
  const [overview, setOverview] = useState<any>(null);
  const [tenants, setTenants] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = async () => {
    try {
      setLoading(true); setError("");
      const [nextOverview, nextTenants] = await Promise.all([
        fetchPlatformUsageOverview(period),
        fetchPlatformTenantUsage(period, search.trim() ? { search: search.trim() } : {})
      ]);
      setOverview(nextOverview); setTenants(nextTenants);
    } catch (err) { setError(getErrorMessage(err, "Unable to load product usage.")); }
    finally { setLoading(false); }
  };

  useEffect(() => { void load(); }, [period]);

  return <div className="space-y-6">
    <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
      <div><p className="text-sm font-semibold uppercase tracking-wide text-orange-600">Product usage</p><h1 className="mt-1 text-3xl font-bold text-slate-950">Tenant adoption & plan usage</h1><p className="mt-2 max-w-3xl text-sm leading-6 text-slate-500">Privacy-safe operational adoption, commercial allowance consumption, and accounts that may need help. Business amounts and ledger payloads are not exposed here.</p></div>
      <div className="flex gap-2"><select value={period} onChange={(e) => setPeriod(e.target.value)} className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"><option>7D</option><option>30D</option><option>90D</option></select><button onClick={() => void load()} disabled={loading} className="inline-flex items-center rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold"><RefreshCw className={`mr-2 h-4 w-4 ${loading ? "animate-spin" : ""}`} />Refresh</button></div>
    </div>

    {error ? <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div> : null}

    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
      <Metric icon={Activity} label="Active today" value={overview?.meaningfullyActiveToday ?? "—"} />
      <Metric icon={Building2} label="Active tenants · 7D" value={overview?.activeTenants7D ?? "—"} />
      <Metric icon={Users} label={`Active tenants · ${period}`} value={overview?.activeTenantsPeriod ?? "—"} />
      <Metric icon={AlertTriangle} label="Paid inactive · 7D" value={overview?.paidInactive7D ?? "—"} warning />
      <Metric icon={Gauge} label="Quota near / reached" value={overview ? `${overview.nearPlanLimit} / ${overview.planLimitReached}` : "—"} warning={Boolean(overview?.planLimitReached)} />
    </div>

    <section className="rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-col gap-3 border-b border-slate-100 p-5 sm:flex-row sm:items-center sm:justify-between"><div><h2 className="font-bold text-slate-950">Tenant usage</h2><p className="text-sm text-slate-500">Meaningful activity and current monthly Sales / Production allowance.</p></div><form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); void load(); }}><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search business or plan" className="min-w-56 rounded-xl border border-slate-300 px-3 py-2 text-sm" /><button className="rounded-xl bg-slate-950 px-4 py-2 text-sm font-semibold text-white">Search</button></form></div>
      <div className="overflow-x-auto"><table className="min-w-full text-left text-sm"><thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500"><tr><th className="px-5 py-3">Tenant</th><th className="px-5 py-3">Plan</th><th className="px-5 py-3">Active days</th><th className="px-5 py-3">Users</th><th className="px-5 py-3">Actions</th><th className="px-5 py-3">Sales quota</th><th className="px-5 py-3">Production quota</th><th className="px-5 py-3">Last meaningful</th></tr></thead><tbody className="divide-y divide-slate-100">{tenants.map((tenant) => <tr key={tenant.tenantId} className="hover:bg-slate-50"><td className="px-5 py-4"><Link href={`/platform-admin/tenants/${tenant.tenantId}`} className="font-semibold text-slate-950 hover:text-orange-700">{tenant.businessName}</Link></td><td className="px-5 py-4">{tenant.planName}<div className="text-xs text-slate-400">{tenant.subscriptionStatus}</div></td><td className="px-5 py-4">{tenant.activeDays}</td><td className="px-5 py-4">{tenant.activeUsers}</td><td className="px-5 py-4">{tenant.meaningfulActions}</td><td className="px-5 py-4"><Quota value={tenant.salesUsage} /></td><td className="px-5 py-4"><Quota value={tenant.productionUsage} /></td><td className="px-5 py-4 text-xs text-slate-500">{tenant.lastMeaningfulActivityAt ? new Date(tenant.lastMeaningfulActivityAt).toLocaleString("en-IN") : "No activity"}</td></tr>)}</tbody></table></div>
      {!loading && tenants.length === 0 ? <div className="p-8 text-center text-sm text-slate-500">No tenants match this view.</div> : null}
    </section>
  </div>;
}

function Metric({ icon: Icon, label, value, warning = false }: { icon: any; label: string; value: any; warning?: boolean }) { return <div className={`rounded-2xl border bg-white p-5 shadow-sm ${warning ? "border-amber-200" : "border-slate-200"}`}><Icon className={`h-5 w-5 ${warning ? "text-amber-600" : "text-orange-600"}`} /><p className="mt-4 text-sm text-slate-500">{label}</p><p className="mt-1 text-2xl font-bold text-slate-950">{value}</p></div>; }
function Quota({ value }: { value: any }) { if (!value) return <span className="text-slate-400">—</span>; const tone = value.state === "REACHED" ? "text-red-700" : value.state?.startsWith("WARNING") ? "text-amber-700" : "text-slate-700"; return <div className={tone}><span className="font-semibold">{value.used}</span> / {value.limit ?? "∞"}<div className="text-xs">{value.state?.replaceAll("_", " ")}</div></div>; }
