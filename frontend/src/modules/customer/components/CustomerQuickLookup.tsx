"use client";

import { useMemo, useState } from "react";
import { useCustomers } from "@/modules/master-data/hooks";
import { useCustomerStore } from "../store";
import { filterLookupRows } from "../customer-lookup-utils";

type LookupCustomer = {
  id: string;
  name: string;
  mobile?: string | null;
  gstin?: string | null;
  district?: string | null;
  status?: "ACTIVE" | "INACTIVE";
  outstanding?: string | null;
  lastPaymentDate?: string | null;
};

export function CustomerQuickLookup({
  selectedCustomerId,
  onSelect,
  placeholder = "Search customer by name/mobile/GSTIN/district"
}: {
  selectedCustomerId?: string;
  onSelect: (customer: LookupCustomer) => void;
  placeholder?: string;
}) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const recentCustomerIds = useCustomerStore((s) => s.recentCustomerIds);
  const customerLookup = useCustomerStore((s) => s.customerLookup);
  const touchRecentCustomer = useCustomerStore((s) => s.touchRecentCustomer);
  const onlineQuery = useCustomers({ search: query || undefined, status: "ALL", page: 1, pageSize: 25 });

  const cachedMatches = useMemo(() => {
    return filterLookupRows(customerLookup, query).slice(0, 25);
  }, [customerLookup, query]);

  const onlineRows = (onlineQuery.data ?? []).map((row) => ({
    id: row.id,
    name: row.name,
    mobile: row.mobile,
    gstin: row.gstin,
    district: row.district,
    status: row.status,
    outstanding: row.accountSummary?.currentOutstanding ?? null,
    lastPaymentDate: row.accountSummary?.lastPaymentDate ?? null
  }));

  const sourceRows = onlineRows.length ? onlineRows : cachedMatches;
  const recentRows = useMemo(() => {
    if (query.trim()) return [];
    const byId = new Map(sourceRows.map((row) => [row.id, row]));
    return recentCustomerIds.map((id) => byId.get(id)).filter(Boolean) as LookupCustomer[];
  }, [query, recentCustomerIds, sourceRows]);

  const rows = recentRows.length ? recentRows : sourceRows;

  return (
    <div className="relative">
      <input
        placeholder={placeholder}
        value={query}
        onFocus={() => setOpen(true)}
        onChange={(e) => {
          setQuery(e.target.value);
          setOpen(true);
        }}
      />
      <div className="mt-1 text-xs text-slate-500">
        {onlineRows.length ? "Live customer search" : "Offline/cached customer search fallback"}
      </div>
      {open ? (
        <div className="absolute z-20 mt-1 max-h-80 w-full overflow-auto rounded-xl border border-slate-200 bg-white shadow-lg">
          {onlineQuery.isLoading ? <p className="px-3 py-2 text-sm text-slate-500">Searching...</p> : null}
          {!onlineQuery.isLoading && rows.length === 0 ? <p className="px-3 py-2 text-sm text-slate-500">No customers found.</p> : null}
          {rows.map((row) => {
            const isSelected = selectedCustomerId === row.id;
            return (
              <button
                key={row.id}
                type="button"
                className={`w-full border-b border-slate-100 px-3 py-2 text-left ${isSelected ? "bg-orange-50" : "hover:bg-slate-50"}`}
                onClick={() => {
                  touchRecentCustomer(row.id);
                  onSelect(row);
                  setQuery(row.name);
                  setOpen(false);
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="font-medium text-slate-800">{row.name}</p>
                  <span className={`rounded-full px-2 py-0.5 text-[11px] ${row.status === "INACTIVE" ? "bg-slate-100 text-slate-600" : "bg-emerald-100 text-emerald-700"}`}>
                    {row.status ?? "ACTIVE"}
                  </span>
                </div>
                <p className="text-xs text-slate-500">{row.mobile ?? "-"} | {row.gstin ?? "-"} | {row.district ?? "-"}</p>
                <p className="text-xs text-slate-600">
                  Outstanding: <span className="font-semibold">{row.outstanding ?? "0"}</span>
                  {"  "}Last Payment: {row.lastPaymentDate ? new Date(row.lastPaymentDate).toLocaleDateString() : "-"}
                </p>
              </button>
            );
          })}
        </div>
      ) : null}
      {open ? <button type="button" className="fixed inset-0 z-10" onClick={() => setOpen(false)} aria-label="Close lookup" /> : null}
    </div>
  );
}
