"use client";

import { FormEvent, useEffect, useState } from "react";
import { CalendarDays, Inbox, MapPin, Phone, Search } from "lucide-react";
import {
  getPlatformLeads,
  updatePlatformLeadStatus,
  type PlatformLeadRow,
  type PublicLeadStatus
} from "@/modules/platform-admin/api";
import { usePlatformAdminStore } from "@/store/platform-admin.store";
import { getErrorMessage } from "@/utils/error";

const STATUSES: PublicLeadStatus[] = ["NEW", "CONTACTED", "QUALIFIED", "CONVERTED", "CLOSED"];
const PAGE_SIZE = 50;

const statusClass: Record<PublicLeadStatus, string> = {
  NEW: "bg-orange-50 text-orange-700 ring-orange-200",
  CONTACTED: "bg-blue-50 text-blue-700 ring-blue-200",
  QUALIFIED: "bg-violet-50 text-violet-700 ring-violet-200",
  CONVERTED: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  CLOSED: "bg-slate-100 text-slate-600 ring-slate-200"
};

const emptySummary: Record<PublicLeadStatus, number> = {
  NEW: 0,
  CONTACTED: 0,
  QUALIFIED: 0,
  CONVERTED: 0,
  CLOSED: 0
};

export default function PlatformLeadsPage() {
  const admin = usePlatformAdminStore((state) => state.admin);
  const canMutate = admin?.role === "SUPER_ADMIN";
  const [rows, setRows] = useState<PlatformLeadRow[]>([]);
  const [summary, setSummary] = useState(emptySummary);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [sourcePage, setSourcePage] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [loading, setLoading] = useState(true);
  const [pendingLeadId, setPendingLeadId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await getPlatformLeads({
        page,
        pageSize: PAGE_SIZE,
        search: query || undefined,
        status: status || undefined,
        sourcePage: sourcePage || undefined,
        dateFrom: dateFrom || undefined,
        dateTo: dateTo || undefined
      });
      setRows(data.rows);
      setTotal(data.total);
      setSummary(data.summary);
    } catch (err) {
      setError(getErrorMessage(err, "Unable to load enquiries."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, query, status, sourcePage, dateFrom, dateTo]);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setPage(1);
    setQuery(search.trim());
  };

  const clearFilters = () => {
    setSearch("");
    setQuery("");
    setStatus("");
    setSourcePage("");
    setDateFrom("");
    setDateTo("");
    setPage(1);
  };

  const changeStatus = async (lead: PlatformLeadRow, nextStatus: PublicLeadStatus) => {
    if (!canMutate || nextStatus === lead.status) return;
    setPendingLeadId(lead.id);
    setError(null);
    try {
      await updatePlatformLeadStatus(lead.id, nextStatus, `Enquiry moved from ${lead.status} to ${nextStatus} in platform administration`);
      await load();
    } catch (err) {
      setError(getErrorMessage(err, "Unable to update enquiry status."));
    } finally {
      setPendingLeadId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex items-center gap-2 text-orange-700"><Inbox className="h-5 w-5" /><span className="text-xs font-semibold uppercase tracking-[0.18em]">Public website</span></div>
          <h1 className="mt-2 text-2xl font-bold sm:text-3xl">Enquiries</h1>
          <p className="mt-1 text-sm text-slate-500">Demo and contact enquiries captured from the BrickOps public website. {total} matching enquiries.</p>
        </div>
        {!canMutate ? <span className="w-fit rounded-full bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700">Read-only access</span> : null}
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
        <SummaryCard label="Matching" value={total} active={!status} onClick={() => { setStatus(""); setPage(1); }} />
        {STATUSES.map((item) => (
          <SummaryCard
            key={item}
            label={labelStatus(item)}
            value={summary[item] ?? 0}
            active={status === item}
            onClick={() => { setStatus(status === item ? "" : item); setPage(1); }}
          />
        ))}
      </div>

      <form onSubmit={submit} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="grid gap-3 lg:grid-cols-[minmax(220px,2fr)_1fr_1fr_1fr_1fr_auto]">
          <div className="relative">
            <Search className="absolute left-3 top-3 h-5 w-5 text-slate-400" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Name, mobile, business or location" className="h-11 w-full rounded-xl border border-slate-300 pl-10 pr-3 text-sm" />
          </div>
          <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} className="h-11 rounded-xl border border-slate-300 px-3 text-sm">
            <option value="">All statuses</option>
            {STATUSES.map((item) => <option key={item} value={item}>{labelStatus(item)}</option>)}
          </select>
          <input value={sourcePage} onChange={(e) => { setSourcePage(e.target.value); setPage(1); }} placeholder="Source page, e.g. /book-demo" className="h-11 rounded-xl border border-slate-300 px-3 text-sm" />
          <input type="date" aria-label="From date" value={dateFrom} onChange={(e) => { setDateFrom(e.target.value); setPage(1); }} className="h-11 rounded-xl border border-slate-300 px-3 text-sm" />
          <input type="date" aria-label="To date" value={dateTo} min={dateFrom || undefined} onChange={(e) => { setDateTo(e.target.value); setPage(1); }} className="h-11 rounded-xl border border-slate-300 px-3 text-sm" />
          <button className="h-11 rounded-xl bg-slate-950 px-5 text-sm font-semibold text-white">Search</button>
        </div>
        {(query || status || sourcePage || dateFrom || dateTo) ? <button type="button" onClick={clearFilters} className="mt-3 text-sm font-semibold text-orange-700">Clear filters</button> : null}
      </form>

      {error ? <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div> : null}

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="hidden grid-cols-[1.35fr_1.2fr_1fr_1fr_150px] gap-4 border-b border-slate-200 bg-slate-50 px-5 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500 lg:grid">
          <span>Enquiry</span><span>Business / location</span><span>Source</span><span>Submitted</span><span>Status</span>
        </div>

        {loading ? (
          <div className="p-10 text-center text-sm text-slate-500">Loading enquiries...</div>
        ) : rows.length === 0 ? (
          <div className="p-10 text-center"><Inbox className="mx-auto h-8 w-8 text-slate-300" /><p className="mt-3 font-semibold text-slate-700">No enquiries match these filters.</p><p className="mt-1 text-sm text-slate-500">New public website enquiries will appear here automatically.</p></div>
        ) : rows.map((lead) => (
          <article key={lead.id} className="border-b border-slate-100 p-5 last:border-0">
            <div className="grid gap-4 lg:grid-cols-[1.35fr_1.2fr_1fr_1fr_150px] lg:items-start">
              <div>
                <div className="flex flex-wrap items-center gap-2"><p className="font-semibold text-slate-900">{lead.name}</p>{lead.numberOfPlants ? <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">{lead.numberOfPlants} {lead.numberOfPlants === 1 ? "plant" : "plants"}</span> : null}</div>
                <a href={`tel:${lead.mobile}`} className="mt-1 inline-flex items-center gap-1.5 text-sm font-medium text-orange-700"><Phone className="h-3.5 w-3.5" />{lead.mobile}</a>
                {lead.message ? <p className="mt-2 line-clamp-2 text-sm leading-5 text-slate-500" title={lead.message}>{lead.message}</p> : null}
              </div>

              <div className="text-sm">
                <p className="font-medium text-slate-800">{lead.businessName ?? "Business not provided"}</p>
                <p className="mt-1 flex items-center gap-1.5 text-slate-500"><MapPin className="h-3.5 w-3.5" />{[lead.cityDistrict, lead.state].filter(Boolean).join(", ") || "Location not provided"}</p>
              </div>

              <div className="text-sm">
                <p className="font-medium text-slate-700">{lead.sourcePage}</p>
                {lead.utmSource ? <p className="mt-1 text-xs text-slate-500">Source: {lead.utmSource}</p> : null}
                {lead.utmCampaign ? <p className="mt-1 text-xs text-slate-500">Campaign: {lead.utmCampaign}</p> : null}
              </div>

              <div className="text-sm text-slate-600">
                <p className="flex items-center gap-1.5"><CalendarDays className="h-3.5 w-3.5" />{formatDateTime(lead.createdAt)}</p>
              </div>

              <div>
                {canMutate ? (
                  <select
                    aria-label={`Status for ${lead.name}`}
                    value={lead.status}
                    disabled={pendingLeadId === lead.id}
                    onChange={(e) => void changeStatus(lead, e.target.value as PublicLeadStatus)}
                    className={`h-9 w-full rounded-xl border-0 px-2 text-xs font-semibold ring-1 ${statusClass[lead.status]} disabled:opacity-60`}
                  >
                    {STATUSES.map((item) => <option key={item} value={item}>{labelStatus(item)}</option>)}
                  </select>
                ) : (
                  <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ${statusClass[lead.status]}`}>{labelStatus(lead.status)}</span>
                )}
              </div>
            </div>
          </article>
        ))}
      </div>

      {pages > 1 ? (
        <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-3">
          <button disabled={page <= 1 || loading} onClick={() => setPage((value) => Math.max(1, value - 1))} className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 disabled:opacity-40">Previous</button>
          <span className="text-sm text-slate-500">Page {page} of {pages}</span>
          <button disabled={page >= pages || loading} onClick={() => setPage((value) => Math.min(pages, value + 1))} className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 disabled:opacity-40">Next</button>
        </div>
      ) : null}
    </div>
  );
}

function SummaryCard({ label, value, active, onClick }: { label: string; value: number; active: boolean; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className={`rounded-2xl border p-4 text-left transition ${active ? "border-orange-300 bg-orange-50 shadow-sm" : "border-slate-200 bg-white hover:border-slate-300"}`}>
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p>
      <p className="mt-1 text-2xl font-bold text-slate-900">{value}</p>
    </button>
  );
}

function labelStatus(value: PublicLeadStatus) {
  return value.charAt(0) + value.slice(1).toLowerCase();
}

function formatDateTime(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  }).format(date);
}
