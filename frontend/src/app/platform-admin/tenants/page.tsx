"use client";

import Link from "next/link";
import { Search, Settings2 } from "lucide-react";
import { FormEvent, useEffect, useState } from "react";
import { TenantLifecycleDialog } from "@/components/platform-admin/tenant-lifecycle-dialog";
import { getPlatformTenants, type PlatformTenantRow } from "@/modules/platform-admin/api";
import { getErrorMessage } from "@/utils/error";

export default function PlatformTenantsPage() {
  const [rows, setRows] = useState<PlatformTenantRow[]>([]);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [selectedTenant, setSelectedTenant] = useState<PlatformTenantRow | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await getPlatformTenants({ search: query || undefined, subscriptionStatus: status || undefined, pageSize: 100 });
      setRows(data.rows);
      setTotal(data.total);
    } catch (err) {
      setError(getErrorMessage(err, "Unable to load tenants."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [query, status]);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setQuery(search.trim());
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold sm:text-3xl">Tenants</h1>
        <p className="mt-1 text-sm text-slate-500">Billing, support and platform access controls. {total} matching tenants.</p>
      </div>

      <form onSubmit={submit} className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-3 h-5 w-5 text-slate-400" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search business name" className="h-11 w-full rounded-xl border border-slate-300 pl-10 pr-3" />
        </div>
        <select value={status} onChange={(e) => setStatus(e.target.value)} className="h-11 rounded-xl border border-slate-300 px-3">
          <option value="">All subscription states</option>
          {["TRIAL", "ACTIVE", "PAST_DUE", "GRACE", "SUSPENDED", "EXPIRED", "CANCELLED"].map((item) => <option key={item}>{item}</option>)}
        </select>
        <button className="h-11 rounded-xl bg-slate-950 px-5 font-semibold text-white">Search</button>
      </form>

      {error ? <div className="rounded-xl bg-red-50 p-4 text-sm text-red-700">{error}</div> : null}

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="hidden grid-cols-[1.7fr_1.15fr_0.8fr_0.9fr_0.8fr_150px] gap-4 border-b bg-slate-50 px-5 py-3 text-xs font-semibold uppercase text-slate-500 lg:grid">
          <span>Tenant</span><span>Owner</span><span>Platform</span><span>Subscription</span><span>Usage</span><span />
        </div>
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">Loading tenants...</div>
        ) : rows.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">No tenants match the filters.</div>
        ) : rows.map((row) => (
          <div key={row.id} className="grid gap-3 border-b border-slate-100 px-5 py-4 last:border-0 lg:grid-cols-[1.7fr_1.15fr_0.8fr_0.9fr_0.8fr_150px] lg:items-center">
            <div>
              <p className="font-semibold">{row.businessName}</p>
              <p className="text-xs text-slate-500">{row.gstin ?? "No GSTIN"} · {new Date(row.createdAt).toLocaleDateString("en-IN")}</p>
            </div>
            <div className="text-sm">
              <p>{row.owner?.fullName ?? "—"}</p>
              <p className="text-xs text-slate-500">{row.owner?.mobile ?? ""}</p>
            </div>
            <div>
              <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${row.status === "ACTIVE" ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-800"}`}>
                {row.status === "ACTIVE" ? "ACTIVE" : "BLOCKED"}
              </span>
            </div>
            <div>
              <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold">{row.subscription?.effectiveStatus ?? "UNCONFIGURED"}</span>
              <p className="mt-1 text-xs text-slate-500">{row.subscription?.plan.name ?? "No plan"}</p>
            </div>
            <p className="text-sm text-slate-600">{row._count.plants} plants · {row._count.users} users</p>
            <div className="flex items-center gap-3">
              <Link href={`/platform-admin/tenants/${row.id}`} className="text-sm font-semibold text-orange-700">Open →</Link>
              <button type="button" onClick={() => setSelectedTenant(row)} className="inline-flex items-center text-sm font-semibold text-slate-700"><Settings2 className="mr-1 h-4 w-4" />Manage</button>
            </div>
          </div>
        ))}
      </div>

      {selectedTenant ? <TenantLifecycleDialog tenant={selectedTenant} onClose={() => setSelectedTenant(null)} onChanged={load} /> : null}
    </div>
  );
}
