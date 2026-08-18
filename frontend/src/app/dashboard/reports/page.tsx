"use client";

import { Suspense, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { AlertTriangle, Download, FileText, Loader2, LockKeyhole } from "lucide-react";
import { useDashboardLayoutContext } from "@/components/dashboard/layout";
import { usePlants } from "@/modules/auth/hooks";
import { reportsApi, type ReportParams, type ReportType } from "@/modules/reports/api";
import { useReport } from "@/modules/reports/hooks";
import type { AppClientError } from "@/utils/error";

type ReportOption = { value: ReportType; label: string; flow: boolean };
type Column = { label: string; value: (row: any) => ReactNode; align?: "left" | "right" };

const REPORTS: ReportOption[] = [
  { value: "production", label: "Production", flow: true },
  { value: "inventory", label: "Inventory", flow: false },
  { value: "sales", label: "Sales", flow: true },
  { value: "financial", label: "Financial Summary", flow: false },
  { value: "expenses", label: "Expenses", flow: true },
  { value: "customers", label: "Customer Financial", flow: false },
  { value: "vendors", label: "Vendor Financial", flow: false },
  { value: "labour", label: "Labour", flow: true },
  { value: "cashiers", label: "Cashier", flow: true },
  { value: "purchases", label: "Purchases", flow: true },
  { value: "collections", label: "Customer Collections", flow: true },
  { value: "vendor-payments", label: "Vendor Payments", flow: true }
];

const SUPERVISOR_REPORTS = new Set<ReportType>(["production", "inventory", "labour"]);
const ACCOUNTANT_REPORTS = new Set<ReportType>([
  "sales", "financial", "expenses", "customers", "vendors", "labour", "cashiers", "purchases", "collections", "vendor-payments"
]);
const SUBSCRIPTION_ERROR_CODES = new Set([
  "PLAN_FEATURE_NOT_AVAILABLE",
  "SUBSCRIPTION_REQUIRED",
  "SUBSCRIPTION_SUSPENDED",
  "SUBSCRIPTION_CANCELLED",
  "SUBSCRIPTION_EXPIRED"
]);
const PAGE_SIZE = 50;

export default function ReportsPage() {
  return <Suspense fallback={<Loading />}><ReportsContent /></Suspense>;
}

function ReportsContent() {
  const search = useSearchParams();
  const { activePlant, roleName } = useDashboardLayoutContext();
  const plants = usePlants().data ?? [];
  const options = useMemo(() => REPORTS.filter((item) => allowed(roleName, item.value)), [roleName]);
  const requested = search.get("report") as ReportType | null;
  const first = requested && options.some((item) => item.value === requested) ? requested : options[0]?.value ?? "production";
  const today = indiaDate();
  const [reportType, setReportType] = useState<ReportType>(first);
  const [plantId, setPlantId] = useState(search.get("plantId") ?? "ALL");
  const [dateFrom, setDateFrom] = useState(search.get("dateFrom") ?? `${today.slice(0, 8)}01`);
  const [dateTo, setDateTo] = useState(search.get("dateTo") ?? today);
  const [page, setPage] = useState(1);
  const [filtersApplied, setFiltersApplied] = useState(true);
  const [exporting, setExporting] = useState(false);

  const selected = REPORTS.find((item) => item.value === reportType) ?? REPORTS[0];
  const validRange = !selected.flow || (!!dateFrom && !!dateTo && dateFrom <= dateTo);
  const params = useMemo<ReportParams>(() => ({
    plantId: plantId === "ALL" ? undefined : plantId,
    ...(selected.flow && dateFrom && dateTo ? {
      dateFrom: toIndiaBusinessIso(dateFrom, false),
      dateTo: toIndiaBusinessIso(dateTo, true)
    } : {}),
    page,
    pageSize: PAGE_SIZE
  }), [plantId, selected.flow, dateFrom, dateTo, page]);

  const query = useReport(reportType, params, filtersApplied && validRange);
  const total = typeof query.data?.total === "number" ? query.data.total : undefined;
  const pages = total === undefined ? 1 : Math.max(1, Math.ceil(total / PAGE_SIZE));

  async function exportPdf() {
    if (!validRange) return;
    setExporting(true);
    try {
      const response = await reportsApi.exportPdf({
        reportType,
        plantId: params.plantId,
        dateFrom: selected.flow ? params.dateFrom : undefined,
        dateTo: selected.flow ? params.dateTo : undefined
      });
      const url = URL.createObjectURL(response.data);
      window.open(url, "_blank", "noopener,noreferrer");
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Reports</h1>
        <p className="mt-1 text-sm text-slate-500">Role-safe operational and financial reporting. Business dates use Asia/Kolkata.</p>
      </div>

      <section className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-5">
          <Field label="Report">
            <select value={reportType} onChange={(e) => { setReportType(e.target.value as ReportType); setPage(1); setFiltersApplied(false); }} className={controlClass}>
              {options.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
            </select>
          </Field>
          <Field label="Plant">
            <select value={plantId} onChange={(e) => { setPlantId(e.target.value); setPage(1); setFiltersApplied(false); }} className={controlClass}>
              <option value="ALL">All allowed plants</option>
              {plants.map((plant) => <option key={plant.id} value={plant.id}>{plant.name}</option>)}
            </select>
          </Field>
          <Field label="From" muted={!selected.flow}>
            <input type="date" disabled={!selected.flow} value={dateFrom} onChange={(e) => { setDateFrom(e.target.value); setFiltersApplied(false); }} className={controlClass} />
          </Field>
          <Field label="To" muted={!selected.flow}>
            <input type="date" disabled={!selected.flow} value={dateTo} onChange={(e) => { setDateTo(e.target.value); setFiltersApplied(false); }} className={controlClass} />
          </Field>
          <div className="flex items-end gap-2">
            <button disabled={!validRange} onClick={() => { setPage(1); setFiltersApplied(true); void query.refetch(); }} className="h-10 flex-1 rounded-xl bg-[#C2410C] px-4 text-sm font-semibold text-white disabled:opacity-50">Generate</button>
            <button disabled={!filtersApplied || !validRange || exporting} onClick={exportPdf} className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-300 text-slate-700 disabled:opacity-50" aria-label="Export PDF">
              {exporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
            </button>
          </div>
        </div>
        {!validRange ? <p className="mt-3 text-sm font-medium text-rose-600">From date cannot be after To date.</p> : null}
      </section>

      <section className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="mb-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FFF7ED] text-[#C2410C]"><FileText className="h-4 w-4" /></span>
            <div><h2 className="font-semibold text-slate-900">{selected.label}</h2><p className="text-xs text-slate-500">{params.plantId ? "Selected plant" : "All allowed plants"}{selected.flow ? ` • ${dateFrom} to ${dateTo}` : ""}</p></div>
          </div>
          {total !== undefined ? <span className="text-xs font-semibold text-slate-500">{total} records</span> : null}
        </div>

        {query.isLoading ? <Loading /> : query.isError ? <ErrorState error={query.error} onRetry={() => void query.refetch()} /> : !filtersApplied ? <Empty text="Update filters and select Generate." /> : <Result type={reportType} data={query.data} />}

        {filtersApplied && total !== undefined && pages > 1 ? (
          <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-4">
            <button disabled={page <= 1} onClick={() => setPage((v) => Math.max(1, v - 1))} className={pagerClass}>Previous</button>
            <span className="text-sm text-slate-500">Page {page} of {pages}</span>
            <button disabled={page >= pages} onClick={() => setPage((v) => Math.min(pages, v + 1))} className={pagerClass}>Next</button>
          </div>
        ) : null}
      </section>
    </div>
  );
}

function Result({ type, data }: { type: ReportType; data: any }) {
  if (!data) return <Empty />;
  if (type === "financial") return <Financial data={data} />;
  if (type === "inventory") return <div className="space-y-6"><Table title="Raw Material Stock" rows={data.rawMaterials ?? []} columns={rawColumns} /><Table title="Finished Goods Stock" rows={data.finishedGoods ?? []} columns={finishedColumns} /></div>;
  return <Table rows={data.rows ?? []} columns={COLUMNS[type] ?? []} />;
}

function Financial({ data }: { data: any }) {
  const values = [
    ["Customer Due", money(data.customerOutstanding)], ["Customer Advance", data.customerAdvance == null ? "Scope-specific N/A" : money(data.customerAdvance)],
    ["Vendor Payable", money(data.vendorPayable)], ["Vendor Advance", data.vendorAdvance == null ? "Scope-specific N/A" : money(data.vendorAdvance)],
    ["Customer Collections", money(data.paymentCollected)], ["Vendor Payments", money(data.paymentPaid)], ["Expenses", money(data.expenseAmount)], ["Labour Work Cost", money(data.labourWorkCost)]
  ];
  return <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{values.map(([label, value]) => <div key={label} className="rounded-2xl border border-slate-200 bg-slate-50 p-4"><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p><p className="mt-2 text-xl font-semibold text-slate-900">{value}</p></div>)}</div>;
}

function Table({ title, rows, columns }: { title?: string; rows: any[]; columns: Column[] }) {
  if (!rows.length) return <Empty />;
  return <div>{title ? <h3 className="mb-2 text-sm font-semibold text-slate-800">{title}</h3> : null}<div className="overflow-x-auto rounded-2xl border border-slate-200"><table className="min-w-full text-sm"><thead className="bg-slate-50"><tr>{columns.map((c) => <th key={c.label} className={`whitespace-nowrap px-3 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500 ${c.align === "right" ? "text-right" : "text-left"}`}>{c.label}</th>)}</tr></thead><tbody className="divide-y divide-slate-100">{rows.map((row, i) => <tr key={row.id ?? row.labour?.id ?? i}>{columns.map((c) => <td key={c.label} className={`whitespace-nowrap px-3 py-3 text-slate-700 ${c.align === "right" ? "text-right" : "text-left"}`}>{c.value(row)}</td>)}</tr>)}</tbody></table></div></div>;
}

const productionColumns: Column[] = [
  { label: "Date", value: (r) => date(r.productionDate) }, { label: "Plant", value: (r) => r.plant?.name ?? "—" }, { label: "Brick", value: (r) => r.brickSize?.name ?? "—" },
  { label: "Shift", value: (r) => r.shift ?? "—" }, { label: "Recipe", value: (r) => r.recipeName ? `${r.recipeName}${r.recipeVersion ? ` v${r.recipeVersion}` : ""}` : "Manual" },
  { label: "Quantity", value: (r) => num(r.quantityProduced), align: "right" }, { label: "Overrides", value: (r) => (r.materialConsumptions ?? []).filter((x: any) => x.isOverridden).length, align: "right" },
  { label: "Material Cost", value: (r) => r.costSnapshot ? money(r.costSnapshot.totalMaterialCost) : "—", align: "right" },
  { label: "Labour Cost", value: (r) => money((r.labourEntries ?? []).reduce((sum: number, x: any) => sum + Number(x.wageAmount ?? 0), 0)), align: "right" },
  { label: "Cost / Brick", value: (r) => r.costSnapshot ? money(r.costSnapshot.costPerBrick) : "—", align: "right" }
];
const rawColumns: Column[] = [{ label: "Plant", value: (r) => r.plant?.name ?? "—" }, { label: "Material", value: (r) => r.material?.name ?? "—" }, { label: "Current", value: (r) => `${num(r.currentQuantity)} ${r.unit?.code ?? ""}` }, { label: "Low Threshold", value: (r) => num(r.lowStockThreshold), align: "right" }];
const finishedColumns: Column[] = [{ label: "Plant", value: (r) => r.plant?.name ?? "—" }, { label: "Brick", value: (r) => r.brickSize?.name ?? "—" }, { label: "Available", value: (r) => num(r.availableQuantity), align: "right" }, { label: "Damaged", value: (r) => num(r.damagedQuantity), align: "right" }];

const COLUMNS: Partial<Record<ReportType, Column[]>> = {
  production: productionColumns,
  sales: [{ label: "Date", value: (r) => date(r.salesDate) }, { label: "Invoice", value: (r) => r.invoiceNumber ?? "—" }, { label: "Customer", value: (r) => r.customer?.name ?? "—" }, { label: "Plant", value: (r) => r.plant?.name ?? "—" }, { label: "Total", value: (r) => money(r.totalAmount), align: "right" }, { label: "Paid", value: (r) => money(r.paidAmount), align: "right" }, { label: "Due", value: (r) => money(r.dueAmount), align: "right" }],
  expenses: [{ label: "Date", value: (r) => date(r.expenseDate) }, { label: "Plant", value: (r) => r.plant?.name ?? "—" }, { label: "Category", value: (r) => r.category?.name ?? "—" }, { label: "Amount", value: (r) => money(r.amount), align: "right" }],
  customers: [{ label: "Customer", value: (r) => r.name }, { label: "Mobile", value: (r) => r.mobile ?? "—" }, { label: "Sales", value: (r) => money(r.totalSales), align: "right" }, { label: "Received", value: (r) => money(r.totalReceived), align: "right" }, { label: "Due", value: (r) => money(r.currentDue), align: "right" }, { label: "Advance", value: (r) => r.availableAdvance == null ? "Scope-specific N/A" : money(r.availableAdvance), align: "right" }],
  vendors: [{ label: "Vendor", value: (r) => r.name }, { label: "Mobile", value: (r) => r.mobile ?? "—" }, { label: "Purchases", value: (r) => money(r.totalPurchases), align: "right" }, { label: "Paid", value: (r) => money(r.totalPaid), align: "right" }, { label: "Payable", value: (r) => money(r.currentPayable), align: "right" }, { label: "Advance", value: (r) => r.availableAdvance == null ? "Scope-specific N/A" : money(r.availableAdvance), align: "right" }],
  labour: [{ label: "Labour", value: (r) => r.labour?.name ?? "—" }, { label: "Plant", value: (r) => r.plant?.name ?? "—" }, { label: "Work", value: (r) => money(r.workAmountInPeriod), align: "right" }, { label: "Paid", value: (r) => money(r.paymentsInPeriod), align: "right" }, { label: "Outstanding", value: (r) => money(r.currentOutstanding), align: "right" }],
  cashiers: [{ label: "Cashier", value: (r) => r.user?.fullName ?? "—" }, { label: "Plant", value: (r) => r.plant?.name ?? "—" }, { label: "Money In", value: (r) => money(r.moneyInPeriod), align: "right" }, { label: "Money Out", value: (r) => money(r.moneyOutPeriod), align: "right" }, { label: "Handovers", value: (r) => money(r.handoverAmountInPeriod), align: "right" }, { label: "Accountable", value: (r) => money(r.currentAccountableBalance), align: "right" }],
  purchases: [{ label: "Date", value: (r) => date(r.purchaseDate) }, { label: "Vendor", value: (r) => r.vendor?.name ?? "—" }, { label: "Material", value: (r) => r.material?.name ?? "—" }, { label: "Plant", value: (r) => r.plant?.name ?? "—" }, { label: "Quantity", value: (r) => `${num(r.quantity)} ${r.unit?.code ?? ""}`, align: "right" }, { label: "Total", value: (r) => money(r.totalAmount), align: "right" }, { label: "Due", value: (r) => money(r.dueAmount), align: "right" }],
  collections: [{ label: "Date", value: (r) => date(r.paymentDate ?? r.payment?.paymentDate) }, { label: "Customer", value: (r) => r.customer?.name ?? r.payment?.customer?.name ?? "—" }, { label: "Plant", value: (r) => r.plant?.name ?? r.sale?.plant?.name ?? "All / Unallocated" }, { label: "Method", value: (r) => r.paymentMethod ?? r.payment?.paymentMethod ?? "—" }, { label: "Amount", value: (r) => money(r.amount), align: "right" }],
  "vendor-payments": [{ label: "Date", value: (r) => date(r.paymentDate) }, { label: "Vendor", value: (r) => r.vendor?.name ?? "—" }, { label: "Plant", value: (r) => r.plant?.name ?? "All / Unallocated" }, { label: "Method", value: (r) => r.paymentMethod ?? "—" }, { label: "Amount", value: (r) => money(r.amount), align: "right" }]
};

function Field({ label, muted, children }: { label: string; muted?: boolean; children: ReactNode }) { return <label className={`text-xs font-semibold text-slate-600 ${muted ? "opacity-50" : ""}`}>{label}{children}</label>; }
function Loading() { return <div className="flex min-h-32 items-center justify-center gap-2 text-sm text-slate-500"><Loader2 className="h-4 w-4 animate-spin" />Loading report…</div>; }
function ErrorState({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const appError = error as Partial<AppClientError> | undefined;
  const isPlanFeature = appError?.code === "PLAN_FEATURE_NOT_AVAILABLE";
  const isSubscriptionError = Boolean(appError?.code && SUBSCRIPTION_ERROR_CODES.has(appError.code));

  if (isPlanFeature) {
    return (
      <div className="flex flex-col gap-4 rounded-2xl border border-amber-200 bg-amber-50 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex gap-3">
          <span className="flex h-10 w-10 flex-none items-center justify-center rounded-xl bg-white text-amber-700 ring-1 ring-amber-200"><LockKeyhole className="h-5 w-5" /></span>
          <div>
            <p className="font-semibold text-amber-950">Advanced Reports are not included in your current plan.</p>
            <p className="mt-1 text-sm leading-6 text-amber-800">Upgrade your plan to view and export this report. Your data is safe and no records were changed.</p>
          </div>
        </div>
      </div>
    );
  }

  if (isSubscriptionError) {
    return (
      <div className="flex gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4">
        <span className="flex h-10 w-10 flex-none items-center justify-center rounded-xl bg-white text-amber-700 ring-1 ring-amber-200"><LockKeyhole className="h-5 w-5" /></span>
        <div>
          <p className="font-semibold text-amber-950">Reports are currently unavailable for this subscription.</p>
          <p className="mt-1 text-sm leading-6 text-amber-800">{appError?.userMessage ?? "Please review your subscription and try again."}</p>
        </div>
      </div>
    );
  }

  if (appError?.statusCode === 403) {
    return (
      <div className="flex gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4">
        <span className="flex h-10 w-10 flex-none items-center justify-center rounded-xl bg-white text-slate-600 ring-1 ring-slate-200"><LockKeyhole className="h-5 w-5" /></span>
        <div>
          <p className="font-semibold text-slate-900">You don’t have access to this report.</p>
          <p className="mt-1 text-sm leading-6 text-slate-600">Ask your BrickOps owner or administrator if you need access.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4 rounded-2xl border border-rose-200 bg-rose-50 p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex gap-3">
        <span className="flex h-10 w-10 flex-none items-center justify-center rounded-xl bg-white text-rose-700 ring-1 ring-rose-200"><AlertTriangle className="h-5 w-5" /></span>
        <div>
          <p className="font-semibold text-rose-950">We couldn’t load this report.</p>
          <p className="mt-1 text-sm leading-6 text-rose-700">{appError?.userMessage ?? "Please try again. Your data was not changed."}</p>
        </div>
      </div>
      <button type="button" onClick={onRetry} className="h-10 rounded-xl border border-rose-300 bg-white px-4 text-sm font-semibold text-rose-800 transition hover:bg-rose-100">Try again</button>
    </div>
  );
}
function Empty({ text = "No records match the selected scope and filters." }: { text?: string }) { return <div className="rounded-2xl border border-dashed border-slate-200 p-8 text-center text-sm text-slate-500">{text}</div>; }
function allowed(role: string | undefined, type: ReportType) { if (role === "Supervisor") return SUPERVISOR_REPORTS.has(type); if (role === "Accountant") return ACCOUNTANT_REPORTS.has(type); return true; }
function indiaDate() { const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date()); const get = (t: string) => parts.find((p) => p.type === t)?.value ?? ""; return `${get("year")}-${get("month")}-${get("day")}`; }
function toIndiaBusinessIso(localDate: string, end: boolean) { return new Date(`${localDate}${end ? "T23:59:59.999" : "T00:00:00.000"}+05:30`).toISOString(); }
function num(value: unknown) { const n = Number(value ?? 0); return new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 }).format(Number.isFinite(n) ? n : 0); }
function money(value: unknown) { const n = Number(value ?? 0); return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(Number.isFinite(n) ? n : 0); }
function date(value: unknown) { if (!value) return "—"; const d = new Date(String(value)); return Number.isNaN(d.getTime()) ? "—" : new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", day: "2-digit", month: "short", year: "numeric" }).format(d); }
const controlClass = "mt-1 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 disabled:bg-slate-100";
const pagerClass = "rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 disabled:opacity-40";
