"use client";

import { useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { ButtonLoader, CardSkeleton, TableSkeleton } from "@/components/ui/loading";
import { RetryState } from "@/components/feedback";
import { useCustomerStatement, useDownloadCustomerStatementPdf } from "@/modules/customer/hooks";

export default function CustomerStatementPage() {
  const { id } = useParams<{ id: string }>();
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [page, setPage] = useState(1);

  const statement = useCustomerStatement(id, {
    dateFrom: dateFrom ? new Date(`${dateFrom}T00:00:00.000Z`).toISOString() : undefined,
    dateTo: dateTo ? new Date(`${dateTo}T23:59:59.999Z`).toISOString() : undefined,
    page,
    pageSize: 50
  });
  const downloadPdf = useDownloadCustomerStatementPdf();

  const rows = statement.data?.ledger.rows ?? [];
  const totals = statement.data?.statement.totals;

  const handleDownload = async () => {
    if (!id) return;
    const blob = await downloadPdf.mutateAsync({
      customerId: id,
      params: {
        dateFrom: dateFrom ? new Date(`${dateFrom}T00:00:00.000Z`).toISOString() : undefined,
        dateTo: dateTo ? new Date(`${dateTo}T23:59:59.999Z`).toISOString() : undefined
      }
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `customer-statement-${id}.pdf`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const printableRange = useMemo(
    () => `${dateFrom || "Beginning"} to ${dateTo || "Today"}`,
    [dateFrom, dateTo]
  );

  if (statement.isLoading) return <div className="space-y-4"><CardSkeleton /><TableSkeleton rows={10} columns={6} /></div>;
  if (statement.error) return <RetryState message="Unable to load statement." onRetry={() => void statement.refetch()} />;
  if (!statement.data) return <div className="rounded-lg border border-slate-200 bg-white p-4 text-sm text-slate-500">No statement data found.</div>;

  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-2xl font-semibold text-slate-900">Customer Statement</h2>
            <p className="text-sm text-slate-600">{statement.data.customer.name} | {statement.data.customer.mobile ?? "-"} | {statement.data.customer.gstin ?? "-"}</p>
            <p className="text-xs text-slate-500">{statement.data.customer.address ?? "-"}</p>
          </div>
          <div className="flex gap-2">
            <button className="rounded-lg border border-slate-300 px-3 py-2 text-sm" type="button" onClick={() => window.print()}>Print</button>
            <ButtonLoader className="onboard-btn-primary" isLoading={downloadPdf.isPending} loadingText="Preparing..." onClick={handleDownload}>Download PDF</ButtonLoader>
          </div>
        </div>
        <div className="mt-3 grid gap-2 md:grid-cols-4">
          <input type="date" value={dateFrom} onChange={(e) => { setDateFrom(e.target.value); setPage(1); }} />
          <input type="date" value={dateTo} onChange={(e) => { setDateTo(e.target.value); setPage(1); }} />
          <div className="rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-700">Period: {printableRange}</div>
          <button className="rounded-lg border border-slate-300 px-3 py-2 text-sm" type="button" onClick={() => { setDateFrom(""); setDateTo(""); setPage(1); }}>Reset</button>
        </div>
      </section>

      <section className="grid gap-3 md:grid-cols-5">
        <Metric label="Opening Balance" value={statement.data.statement.openingBalance.toFixed(2)} />
        <Metric label="Total Debit" value={(totals?.debit ?? 0).toFixed(2)} />
        <Metric label="Total Credit" value={(totals?.credit ?? 0).toFixed(2)} />
        <Metric label="Net Movement" value={(totals?.net ?? 0).toFixed(2)} />
        <Metric label="Closing Balance" value={statement.data.statement.closingBalance.toFixed(2)} />
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white">
        <div className="grid grid-cols-[1fr_1fr_1fr_1fr_1fr_2fr] gap-2 border-b border-slate-200 bg-slate-50 px-4 py-3 text-xs font-semibold text-slate-700">
          <span>Date</span><span>Type</span><span>Debit</span><span>Credit</span><span>Balance</span><span>Notes</span>
        </div>
        {rows.length === 0 ? <div className="p-4 text-sm text-slate-500">No statement rows for selected range.</div> : rows.map((row) => (
          <div key={row.id} className="grid grid-cols-[1fr_1fr_1fr_1fr_1fr_2fr] gap-2 border-b border-slate-100 px-4 py-3 text-sm">
            <span>{new Date(row.createdAt).toLocaleDateString()}</span>
            <span>{row.entryType}</span>
            <span>{row.debit}</span>
            <span>{row.credit}</span>
            <span>{row.balanceAfter}</span>
            <span className="truncate">{row.notes ?? "-"}</span>
          </div>
        ))}
        <div className="flex items-center justify-end gap-2 p-3">
          <button className="rounded border border-slate-300 px-3 py-1.5 text-sm disabled:opacity-50" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>Prev</button>
          <span className="text-sm text-slate-600">Page {statement.data.ledger.page}</span>
          <button className="rounded border border-slate-300 px-3 py-1.5 text-sm disabled:opacity-50" disabled={statement.data.ledger.page * statement.data.ledger.pageSize >= statement.data.ledger.total} onClick={() => setPage((p) => p + 1)}>Next</button>
        </div>
      </section>
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return <div className="rounded-2xl border border-slate-200 bg-white p-4"><p className="text-xs text-slate-500">{label}</p><p className="text-xl font-semibold text-slate-900">{value}</p></div>;
}
