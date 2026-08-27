"use client";

import Link from "next/link";
import { Search, Settings2, X, Building2 } from "lucide-react";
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

  const clearSearch = () => {
    setSearch("");
    setQuery("");
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold sm:text-3xl">Tenants</h1>
        <p className="mt-1 text-sm text-slate-500">
          Billing, support and platform access controls. {total} matching {total === 1 ? "tenant" : "tenants"}.
        </p>
      </div>

      <form
        onSubmit={submit}
        className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs md:grid-cols-[1fr_1fr_auto] md:items-center"
      >
        {/* Search Input Container (50% equal width) */}
        <div className="relative min-w-0">
          <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5">
            <Search className="h-4 w-4 text-slate-400" />
          </div>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by business name, owner, mobile, plant, GSTIN..."
            className="!min-h-[44px] !h-11 !w-full !rounded-xl !border !border-slate-300 !bg-slate-50/60 !pl-10 !pr-9 text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:!border-slate-900 focus:!bg-white focus:!ring-2 focus:!ring-slate-900/10 focus:!outline-none"
          />
          {search ? (
            <button
              type="button"
              onClick={clearSearch}
              className="absolute inset-y-0 right-0 flex items-center pr-3 text-slate-400 hover:text-slate-600"
              aria-label="Clear search"
            >
              <X className="h-4 w-4" />
            </button>
          ) : null}
        </div>

        {/* Subscription Status Filter Dropdown (50% equal width) */}
        <div className="min-w-0">
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="!min-h-[44px] !h-11 !w-full !rounded-xl !border !border-slate-300 !bg-slate-50/60 !px-3 text-sm font-medium text-slate-700 focus:!border-slate-900 focus:!bg-white focus:!ring-2 focus:!ring-slate-900/10 focus:!outline-none"
          >
            <option value="">All subscription states</option>
            {["TRIAL", "ACTIVE", "PAST_DUE", "GRACE", "SUSPENDED", "EXPIRED", "CANCELLED"].map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="submit"
            className="inline-flex !h-11 items-center justify-center rounded-xl bg-slate-900 px-6 text-sm font-semibold text-white shadow-xs transition hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
          >
            Search
          </button>
          {query || status ? (
            <button
              type="button"
              onClick={() => {
                setSearch("");
                setQuery("");
                setStatus("");
              }}
              className="inline-flex !h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-medium text-slate-600 shadow-2xs transition hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900"
            >
              Reset
            </button>
          ) : null}
        </div>
      </form>

      {error ? <div className="rounded-xl bg-red-50 p-4 text-sm text-red-700">{error}</div> : null}

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="hidden grid-cols-[1.7fr_1.15fr_0.8fr_0.9fr_0.8fr_150px] gap-4 border-b bg-slate-50 px-5 py-3 text-xs font-semibold uppercase text-slate-500 lg:grid">
          <span>Tenant</span><span>Owner</span><span>Platform</span><span>Subscription</span><span>Usage</span><span />
        </div>
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">Loading tenants...</div>
        ) : rows.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">No tenants match the search criteria.</div>
        ) : rows.map((row) => (
          <div key={row.id} className="grid gap-3 border-b border-slate-100 px-5 py-4 last:border-0 lg:grid-cols-[1.7fr_1.15fr_0.8fr_0.9fr_0.8fr_150px] lg:items-center">
            <div>
              <p className="font-semibold text-slate-900">{row.businessName}</p>
              <p className="text-xs text-slate-500">{row.gstin ?? "No GSTIN"} · {new Date(row.createdAt).toLocaleDateString("en-IN")}</p>
              {row.plants && row.plants.length > 0 ? (
                <div className="mt-1 flex flex-wrap items-center gap-1">
                  {row.plants.map((plantName, idx) => (
                    <span key={idx} className="inline-flex items-center gap-1 rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-600">
                      <Building2 className="h-2.5 w-2.5 text-slate-400" />
                      <span>{plantName}</span>
                    </span>
                  ))}
                </div>
              ) : null}
            </div>
            <div className="text-sm">
              <p className="font-medium text-slate-800">{row.owner?.fullName ?? "—"}</p>
              <p className="text-xs font-medium text-slate-600">{row.owner?.mobile ?? ""}</p>
              {row.owner?.email ? <p className="text-xs text-slate-400 truncate">{row.owner.email}</p> : null}
            </div>
            <div>
              <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${row.status === "ACTIVE" ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-800"}`}>
                {row.status === "ACTIVE" ? "ACTIVE" : "BLOCKED"}
              </span>
            </div>
            <div>
              <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-800">{row.subscription?.effectiveStatus ?? "UNCONFIGURED"}</span>
              <p className="mt-1 text-xs text-slate-500">{row.subscription?.plan.name ?? "No plan"}</p>
            </div>
            <p className="text-sm text-slate-600">{row._count.plants} {row._count.plants === 1 ? "plant" : "plants"} · {row._count.users} {row._count.users === 1 ? "user" : "users"}</p>
            <div className="flex items-center gap-3">
              <Link href={`/platform-admin/tenants/${row.id}`} className="text-sm font-semibold text-orange-700 hover:text-orange-800">Open →</Link>
              <button type="button" onClick={() => setSelectedTenant(row)} className="inline-flex items-center text-sm font-semibold text-slate-700 hover:text-slate-900"><Settings2 className="mr-1 h-4 w-4" />Manage</button>
            </div>
          </div>
        ))}
      </div>

      {selectedTenant ? <TenantLifecycleDialog tenant={selectedTenant} onClose={() => setSelectedTenant(null)} onChanged={load} /> : null}
    </div>
  );
}
