"use client";

import { ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import {
  AlertTriangle,
  Calendar,
  ChevronDown,
  CheckCircle2,
  Clock3,
  Download,
  Eye,
  IndianRupee,
  LayoutGrid,
  Loader2,
  MoreVertical,
  Package,
  Plus,
  RefreshCw,
  Search,
  Table as TableIcon,
  Trash2,
  Wallet
} from "lucide-react";
import { ErrorState } from "@/components/feedback";
import { CardSkeleton, TableSkeleton } from "@/components/ui/loading";
import { usePlants } from "@/modules/auth/hooks";
import { PaymentMethod } from "@/modules/inventory/api";
import { useCreatePurchase, usePurchases, useDeletePurchase } from "@/modules/inventory/hooks";
import { useInventoryStore } from "@/modules/inventory/store";
import { useCreateVendor, useMaterials, useVendors } from "@/modules/master-data/hooks";
import { useMasterCacheStore } from "@/modules/master-data/store";
import { useVendorSummary } from "@/modules/vendor/hooks";
import { SettlementSummaryCard } from "@/components/finance/SettlementSummaryCard";
import { errorMapper } from "@/utils/error";
import { getErrorMessage } from "@/utils/error";
import { useCashiers } from "@/modules/cashier/hooks";

type PaymentStatus = "PAID" | "PARTIAL" | "DUE";
type SelectOption = { value: string; label: string };

type PurchaseRow = {
  id: string;
  purchaseDate: string;
  createdAt?: string;
  vendor?: { id: string; name: string };
  material?: { id: string; name: string; unit?: { code?: string; name?: string } };
  plant?: { id: string; name: string };
  quantity: string | number;
  totalAmount: string | number;
  paidAmount: string | number;
  dueAmount: string | number;
  advanceApplied?: string | number;
  paymentStatus: PaymentStatus;
  paymentMethod?: PaymentMethod;
  paymentDate?: string | null;
  paymentNotes?: string | null;
  invoiceNumber?: string | null;
  notes?: string | null;
  createdByUser?: { id: string; fullName: string };
  cashier?: { id: string; name: string; user?: { id: string; fullName: string } } | null;
};

type PurchaseFormValues = {
  plantId: string;
  vendorId: string;
  materialId: string;
  quantity?: number;
  rate?: number;
  totalValue?: number;
  transportCost?: number;
  invoiceNumber?: string;
  purchaseDate: string;
  notes?: string;
  paymentStatus: PaymentStatus;
  paidAmount?: number;
  paymentMethod?: PaymentMethod | "";
  paymentNotes?: string;
  cashierId?: string;
};

const paymentMethods: PaymentMethod[] = ["CASH", "UPI", "BANK_TRANSFER", "CHEQUE"];
const vendorMobilePattern = /^[6-9]\d{9}$/;
const vendorGstinPattern = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][A-Z0-9]{3}$/;

const toNumber = (value: unknown) => Number(value ?? 0);

const toISOForInput = (value?: string) => {
  const date = value ? new Date(value) : new Date();
  if (Number.isNaN(date.getTime())) return new Date().toISOString().slice(0, 16);
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
};

function formatRateForInput(val: number): string {
  if (!Number.isFinite(val) || val < 0) return "";
  const str = val.toString();
  const parts = str.split(".");
  if (parts.length === 1) {
    return val.toFixed(2);
  }
  const decimals = parts[1];
  if (decimals.length <= 2) {
    return val.toFixed(2);
  }
  if (decimals.length > 4) {
    return val.toFixed(4);
  }
  return val.toString();
}

function calculateAmounts(quantity: number, rate: number, transportCost: number) {
  const materialAmount = (Number.isFinite(quantity) ? quantity : 0) * (Number.isFinite(rate) ? rate : 0);
  const transport = Number.isFinite(transportCost) ? transportCost : 0;
  const total = materialAmount + transport;
  return { materialAmount, transportAmount: transport, totalAmount: total };
}

function derivePaidAmount(status: PaymentStatus, paidAmount: number, totalAmount: number) {
  if (status === "PAID") return totalAmount;
  if (status === "DUE") return 0;
  return Number.isFinite(paidAmount) ? paidAmount : 0;
}

function validatePaymentState(status: PaymentStatus, paidAmount: number, totalAmount: number, paymentMethod?: string) {
  if (status === "PAID") {
    if (Math.abs(paidAmount - totalAmount) > 0.0001) return "For PAID purchases, paid amount must equal total amount.";
    if (!paymentMethod) return "Payment method is required for PAID purchases.";
  }
  if (status === "PARTIAL") {
    if (!(paidAmount > 0 && paidAmount < totalAmount)) return "For PARTIAL purchases, paid amount must be greater than 0 and less than total.";
    if (!paymentMethod) return "Payment method is required for PARTIAL purchases.";
  }
  if (status === "DUE" && paidAmount !== 0) return "For DUE purchases, paid amount must be 0.";
  return null;
}

function getAdvanceApplied(row: PurchaseRow) {
  return Number(row.advanceApplied ?? 0);
}

function getPaidNow(row: PurchaseRow) {
  return Number(row.paidAmount ?? 0);
}

function getSettledAmount(row: PurchaseRow) {
  return getAdvanceApplied(row) + getPaidNow(row);
}

function getDueAmount(row: PurchaseRow) {
  if (row.dueAmount !== undefined && row.dueAmount !== null) return Math.max(Number(row.dueAmount ?? 0), 0);
  return Math.max(toNumber(row.totalAmount) - getSettledAmount(row), 0);
}

function formatHowPaid(row: PurchaseRow) {
  const pieces: string[] = [];
  const advance = getAdvanceApplied(row);
  const paidNow = getPaidNow(row);

  if (advance > 0) pieces.push(`Advance ${formatCurrency(advance)}`);
  if (paidNow > 0) pieces.push(`${row.paymentMethod ?? "Cash"} ${formatCurrency(paidNow)}`);
  return pieces.length ? pieces.join(" + ") : "-";
}

function formatPurchaseStatus(row: PurchaseRow) {
  return row.paymentStatus ?? (getDueAmount(row) <= 0 ? "PAID" : getSettledAmount(row) > 0 ? "PARTIAL" : "DUE");
}

export default function MaterialPurchasesPage() {
  const [openNewPurchase, setOpenNewPurchase] = useState(false);
  const [selectedPurchase, setSelectedPurchase] = useState<PurchaseRow | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<PurchaseRow | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | PaymentStatus>("ALL");
  const [vendorFilter, setVendorFilter] = useState<string>("ALL");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [openDateRange, setOpenDateRange] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [actionNotice, setActionNotice] = useState<{ type: "success" | "info" | "error"; message: string } | null>(null);
  const [viewMode, setViewMode] = useState<"CARD" | "TABLE">("TABLE");

  useEffect(() => {
    if (typeof window !== "undefined" && window.innerWidth < 768) {
      setViewMode("CARD");
    }
  }, []);

  const purchasesQuery = usePurchases({ page, pageSize });
  const deletePurchaseMutation = useDeletePurchase();
  const createPurchase = useCreatePurchase();
  const plantsQuery = usePlants();
  const vendorsQuery = useVendors();
  const materialsQuery = useMaterials();

  const queuedPurchases = useInventoryStore((s) => s.purchaseQueue);
  const enqueuePurchase = useInventoryStore((s) => s.enqueuePurchase);
  const cachedMaster = useMasterCacheStore((s) => s.snapshot);

  const purchaseRows = (purchasesQuery.data ?? []) as PurchaseRow[];
  const plants = plantsQuery.data ?? [];
  const vendors = vendorsQuery.data ?? cachedMaster?.vendors ?? [];
  const materials = materialsQuery.data ?? cachedMaster?.materials ?? [];
  const statusFilterOptions: SelectOption[] = [
    { value: "ALL", label: "All Payment Status" },
    { value: "PAID", label: "Paid" },
    { value: "PARTIAL", label: "Partial" },
    { value: "DUE", label: "Due" }
  ];
  const vendorFilterOptions: SelectOption[] = [
    { value: "ALL", label: "All Vendors" },
    ...vendors.map((vendor) => ({ value: vendor.id, label: vendor.name }))
  ];
  const mastersLoading = plantsQuery.isLoading || vendorsQuery.isLoading || materialsQuery.isLoading;
  const mastersUnavailable = !mastersLoading && (!plants.length || !vendors.length || !materials.length);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return purchaseRows.filter((row) => {
      if (statusFilter !== "ALL" && row.paymentStatus !== statusFilter) return false;
      if (vendorFilter !== "ALL" && row.vendor?.id !== vendorFilter) return false;

      const rowDate = new Date(row.purchaseDate);
      if (dateFrom) {
        const from = new Date(`${dateFrom}T00:00:00`);
        if (rowDate < from) return false;
      }
      if (dateTo) {
        const to = new Date(`${dateTo}T23:59:59`);
        if (rowDate > to) return false;
      }

      if (!q) return true;
      return [row.vendor?.name ?? "", row.material?.name ?? "", row.invoiceNumber ?? "", row.plant?.name ?? ""].some((value) =>
        value.toLowerCase().includes(q)
      );
    });
  }, [purchaseRows, statusFilter, vendorFilter, dateFrom, dateTo, search]);

  const kpis = useMemo(() => {
    const today = new Date();
    const isToday = (date: string) => {
      const d = new Date(date);
      return d.getFullYear() === today.getFullYear() && d.getMonth() === today.getMonth() && d.getDate() === today.getDate();
    };

    const todayPurchases = filteredRows.filter((row) => isToday(row.purchaseDate));
    return {
      todayAmount: todayPurchases.reduce((sum, row) => sum + toNumber(row.totalAmount), 0),
      todayCount: todayPurchases.length,
      pendingDues: filteredRows.reduce((sum, row) => sum + toNumber(row.dueAmount), 0),
      partialCount: filteredRows.filter((row) => row.paymentStatus === "PARTIAL").length,
      offlineQueue: queuedPurchases.length
    };
  }, [filteredRows, queuedPurchases.length]);

  const canGoPrev = page > 1;
  const canGoNext = purchaseRows.length === pageSize;

  const exportRows = () => {
    const headers = ["Date", "Vendor", "Material", "Quantity", "Unit", "Total", "Paid", "Due", "Status", "How Paid", "Invoice", "Plant"];
    const lines = filteredRows.map((row) => [
      formatDate(row.purchaseDate),
      row.vendor?.name ?? "-",
      row.material?.name ?? "-",
      String(row.quantity),
      row.material?.unit?.code ?? row.material?.unit?.name ?? "-",
      toNumber(row.totalAmount).toFixed(2),
      getSettledAmount(row).toFixed(2),
      getDueAmount(row).toFixed(2),
      row.paymentStatus,
      formatHowPaid(row),
      row.invoiceNumber ?? "",
      row.plant?.name ?? "-"
    ]);
    const csv = [headers, ...lines].map((line) => line.map((value) => `"${String(value).replaceAll('"', '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `material-purchases-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const onDeleteClick = (row: PurchaseRow) => setConfirmDelete(row);
  const onConfirmDelete = async (reason: string) => {
    if (!confirmDelete) return;
    try {
      setActionNotice(null);
      await deletePurchaseMutation.mutateAsync({
        id: confirmDelete.id,
        reason
      });
      setConfirmDelete(null);
      setActionNotice({
        type: "success",
        message: "Material purchase deleted successfully."
      });
    } catch (error) {
      setActionNotice({
        type: "error",
        message: getErrorMessage(error, "Failed to delete purchase. Please verify stock has not been consumed.")
      });
      setConfirmDelete(null);
    }
  };
  const onEditClick = (row: PurchaseRow) => {
    setActionNotice({
      type: "info",
      message: "Edit is not available yet for purchases. Use payment and ledger workflows for corrective entries."
    });
    setSelectedPurchase(row);
  };

  return (
    <div className="space-y-5 pb-24 md:pb-8">
      {actionNotice ? (
        <div className={`rounded-xl border px-4 py-3 text-sm ${actionNotice.type === "success" ? "border-emerald-200 bg-emerald-50 text-emerald-800" :
            actionNotice.type === "error" ? "border-rose-200 bg-rose-50 text-rose-800" :
              "border-sky-200 bg-sky-50 text-sky-800"
          }`}>
          {actionNotice.message}
        </div>
      ) : null}
      {purchasesQuery.error ? <ErrorState message={getErrorMessage(purchasesQuery.error, "Unable to load purchase history.")} /> : null}

      {mastersLoading ? (
        <section className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          <CardSkeleton />
          <CardSkeleton />
          <CardSkeleton />
          <CardSkeleton />
        </section>
      ) : (
        <section className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          <KpiCard
            icon={<IndianRupee className="h-5 w-5 text-blue-600" />}
            label="Today's Purchases"
            value={formatCurrency(kpis.todayAmount)}
            note={`${kpis.todayCount} purchases`}
            accentColor="bg-blue-600"
            valueClassName="text-slate-900 font-mono"
            bgClass="bg-blue-50/20"
          />
          <KpiCard
            icon={<Wallet className="h-5 w-5 text-rose-600" />}
            label="Pending Vendor Dues"
            value={formatCurrency(kpis.pendingDues)}
            note="Outstanding amount"
            accentColor="bg-rose-600"
            valueClassName="text-rose-600 font-mono"
            bgClass="bg-rose-50/30"
          />
          <KpiCard
            icon={<Clock3 className="h-5 w-5 text-amber-600" />}
            label="Partial Payments"
            value={String(kpis.partialCount)}
            note="Need follow-up"
            accentColor="bg-amber-600"
            valueClassName="text-amber-800 font-mono"
            bgClass="bg-amber-50/25"
          />
          <KpiCard
            icon={<RefreshCw className="h-5 w-5 text-violet-600" />}
            label="Offline Queue"
            value={String(kpis.offlineQueue)}
            note={kpis.offlineQueue > 0 ? "Pending sync" : "All synced"}
            accentColor="bg-violet-600"
            valueClassName="text-violet-950 font-bold"
            bgClass="bg-violet-50/25"
          />
        </section>
      )}

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="space-y-3 border-b border-slate-200 p-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-slate-100">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Filter Material Purchases
            </span>
            <div className="w-full sm:w-auto h-10 p-1 bg-slate-100/90 rounded-xl border border-slate-200 flex items-center flex-shrink-0">
              <button
                type="button"
                onClick={() => setViewMode("CARD")}
                className={`flex-1 sm:flex-initial h-full px-4 text-xs font-bold rounded-lg transition inline-flex items-center justify-center gap-1.5 ${
                  viewMode === "CARD"
                    ? "bg-white text-[#7A1F2B] shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
                <span>Cards</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode("TABLE")}
                className={`flex-1 sm:flex-initial h-full px-4 text-xs font-bold rounded-lg transition inline-flex items-center justify-center gap-1.5 ${
                  viewMode === "TABLE"
                    ? "bg-white text-[#7A1F2B] shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <TableIcon className="h-3.5 w-3.5" />
                <span>Table</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2 md:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_200px_220px_170px_120px_150px]">
            <label className="relative">
              <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
              <input className="w-full pl-9" placeholder="Search by vendor, material, invoice..." value={search} onChange={(e) => setSearch(e.target.value)} />
            </label>
            <div className="relative">
              <button
                className="inline-flex h-12 w-full items-center justify-between rounded-xl border border-slate-300 bg-white px-4 text-base font-normal text-slate-900"
                onClick={() => setOpenDateRange((v) => !v)}
                type="button"
              >
                <span className="inline-flex items-center gap-2 font-normal">
                  <Calendar className="h-4 w-4 text-slate-500" />
                  Date Range
                </span>
                <ChevronDown className="h-4 w-4 text-slate-500" />
              </button>
              {openDateRange ? (
                <div className="absolute left-0 top-12 z-20 w-[280px] rounded-xl border border-slate-200 bg-white p-3 shadow-lg">
                  <label className="mb-2 block text-xs font-medium text-slate-500">From</label>
                  <input className="mb-3 w-full" type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
                  <label className="mb-2 block text-xs font-medium text-slate-500">To</label>
                  <input className="w-full" type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
                  <div className="mt-3 flex justify-end">
                    <button
                      className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700"
                      onClick={() => {
                        setDateFrom("");
                        setDateTo("");
                      }}
                      type="button"
                    >
                      Clear
                    </button>
                  </div>
                </div>
              ) : null}
            </div>
            <PurchaseInlineSelect
              value={statusFilter}
              onChange={(value) => setStatusFilter(value as "ALL" | PaymentStatus)}
              options={statusFilterOptions}
              placeholder="All Payment Status"
            />
            <PurchaseInlineSelect
              value={vendorFilter}
              onChange={setVendorFilter}
              options={vendorFilterOptions}
              placeholder="All Vendors"
            />
            <button className="onboard-btn-secondary inline-flex h-12 w-full items-center justify-center gap-2 px-4 whitespace-nowrap" onClick={exportRows} type="button">
              <Download className="h-4 w-4" /> Export
            </button>
            <button className="onboard-btn-primary inline-flex h-12 w-full items-center justify-center gap-2 whitespace-nowrap" onClick={() => setOpenNewPurchase(true)} type="button">
              <Plus className="h-4 w-4" /> New Purchase
            </button>
          </div>

          {mastersUnavailable ? (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">Plant, vendor, or material master data is unavailable. Sync and retry.</div>
          ) : null}
          {queuedPurchases.length > 0 ? (
            <div className="rounded-xl border border-violet-200 bg-violet-50 px-3 py-2 text-sm text-violet-800">
              {queuedPurchases.length} purchase(s) queued offline. They will sync automatically when internet is available.
            </div>
          ) : null}
        </div>

        {purchasesQuery.isLoading ? (
          <div className="p-4">
            <TableSkeleton rows={8} columns={10} />
          </div>
        ) : null}

        {!purchasesQuery.isLoading && filteredRows.length === 0 ? (
          <div className="p-10 text-center">
            <Package className="mx-auto h-10 w-10 text-slate-300" />
            <p className="mt-3 text-base font-semibold text-slate-900">No purchases found</p>
            <p className="mt-1 text-sm text-slate-500">Try adjusting filters or create a new purchase.</p>
          </div>
        ) : null}

        {!purchasesQuery.isLoading && filteredRows.length > 0 ? (
          <>
            {viewMode === "CARD" ? (
              <div className="p-4 space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {filteredRows.map((row) => {
                    const accentColor =
                      row.paymentStatus === "PAID"
                        ? "bg-emerald-600"
                        : row.paymentStatus === "PARTIAL"
                        ? "bg-amber-600"
                        : "bg-rose-600";

                    return (
                      <article
                        key={row.id}
                        className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-5 pl-6 pb-5 shadow-sm hover:shadow-md transition space-y-4"
                      >
                        <div className={`absolute left-0 top-0 bottom-0 w-1.5 ${accentColor}`} />

                        {/* Header */}
                        <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
                          <div className="min-w-0">
                            <h3 className="font-bold text-slate-900 text-base truncate">{row.vendor?.name ?? "-"}</h3>
                            <p className="mt-0.5 text-xs font-medium text-slate-500 truncate">
                              {row.material?.name ?? "-"} • <span className="font-mono font-bold text-slate-800">{formatQuantity(row.quantity)}</span> {row.material?.unit?.code ?? ""}
                            </p>
                          </div>
                          <StatusBadge status={row.paymentStatus} />
                        </div>

                        {/* Details Grid */}
                        <div className="grid grid-cols-2 gap-2.5 text-xs">
                          <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                            <span className="text-slate-500 text-[11px] block font-bold uppercase tracking-wider">Total Amount</span>
                            <span className="font-bold text-slate-900 mt-0.5 block font-mono text-sm">{formatCurrency(toNumber(row.totalAmount))}</span>
                          </div>
                          <div className="bg-emerald-50/70 p-2.5 rounded-xl border border-emerald-200/80">
                            <span className="text-emerald-700 text-[11px] block font-bold uppercase tracking-wider">Paid</span>
                            <span className="font-bold text-emerald-800 mt-0.5 block font-mono text-xs">{formatCurrency(getSettledAmount(row))}</span>
                          </div>
                          <div className="bg-rose-50/80 p-2.5 rounded-xl border border-rose-200/80">
                            <span className="text-rose-700 text-[11px] block font-bold uppercase tracking-wider">Due</span>
                            <span className="font-extrabold text-rose-700 mt-0.5 block font-mono text-xs">{formatCurrency(getDueAmount(row))}</span>
                          </div>
                          <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                            <span className="text-slate-500 text-[11px] block font-bold uppercase tracking-wider">How Paid</span>
                            <span className="font-semibold text-slate-800 mt-0.5 block text-xs">{formatHowPaid(row)}</span>
                          </div>
                          <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                            <span className="text-slate-500 text-[11px] block font-bold uppercase tracking-wider">Date & Invoice</span>
                            <span className="font-semibold text-slate-800 mt-0.5 block text-xs">{formatDate(row.purchaseDate)}</span>
                            <span className="text-slate-500 text-[11px] block truncate">{row.invoiceNumber || "No invoice"}</span>
                          </div>
                        </div>

                        {/* How Paid / Recorded By */}
                        <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-2.5 text-xs space-y-1">
                          <div className="flex items-center justify-between">
                            <span className="text-slate-500 text-[11px]">Recorded By:</span>
                            <span className="font-medium text-slate-900">{row.createdByUser?.fullName ?? "-"}</span>
                          </div>
                          <div className="flex items-center justify-between">
                            <span className="text-slate-500 text-[11px]">How Paid:</span>
                            <span className="font-medium text-slate-900">{formatHowPaid(row)}</span>
                          </div>
                        </div>

                        {/* Actions Footer */}
                        <div className="pt-3 border-t border-slate-100 flex items-center gap-2">
                          <button
                            className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 transition"
                            onClick={() => setSelectedPurchase(row)}
                            type="button"
                          >
                            View
                          </button>
                          <button
                            className="rounded-xl border border-slate-300 px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 transition"
                            onClick={() => onEditClick(row)}
                            type="button"
                          >
                            Edit
                          </button>
                          <button
                            className="rounded-xl border border-rose-200 px-3.5 py-2 text-xs font-bold text-rose-600 hover:bg-rose-50 transition"
                            onClick={() => onDeleteClick(row)}
                            type="button"
                          >
                            Delete
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full table-fixed text-sm">
                  <thead className="sticky top-0 z-10 bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-700">
                    <tr>
                      <th className="px-4 py-3">Date</th>
                      <th className="px-4 py-3">Vendor</th>
                      <th className="px-4 py-3">Material</th>
                      <th className="px-4 py-3 text-right">Qty</th>
                      <th className="px-4 py-3">Unit</th>
                      <th className="px-4 py-3 text-right">Total Amount</th>
                      <th className="px-4 py-3 text-right">Paid</th>
                      <th className="px-4 py-3 text-right">Due</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">How Paid</th>
                      <th className="px-4 py-3">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredRows.map((row) => (
                      <tr key={row.id} className="border-t border-slate-100 hover:bg-slate-50/70 transition">
                        <td className="px-4 py-3 align-top">
                          <p className="font-medium text-slate-900">{formatDate(row.purchaseDate)}</p>
                          <p className="text-xs text-slate-500">{formatTime(row.purchaseDate)}</p>
                        </td>
                        <td className="px-4 py-3 align-top">
                          <p className="font-medium text-slate-900">{row.vendor?.name ?? "-"}</p>
                        </td>
                        <td className="px-4 py-3 align-top">
                          <p className="font-medium text-slate-900">{row.material?.name ?? "-"}</p>
                          <p className="text-xs text-slate-500">Invoice: {row.invoiceNumber || "-"}</p>
                        </td>
                        <td className="px-4 py-3 text-right font-semibold font-mono text-slate-900">{formatQuantity(row.quantity)}</td>
                        <td className="px-4 py-3">{row.material?.unit?.code ?? row.material?.unit?.name ?? "-"}</td>
                        <td className="px-4 py-3 text-right font-semibold font-mono text-slate-900">{formatCurrency(toNumber(row.totalAmount))}</td>
                        <td className="px-4 py-3 text-right font-semibold font-mono text-emerald-600">{formatCurrency(getSettledAmount(row))}</td>
                        <td className="px-4 py-3 text-right font-semibold font-mono text-rose-600">{formatCurrency(getDueAmount(row))}</td>
                        <td className="px-4 py-3">
                          <StatusBadge status={row.paymentStatus} />
                        </td>
                        <td className="px-4 py-3 align-top">
                          <p className="text-xs font-medium text-slate-900">{formatHowPaid(row)}</p>
                          <p className="text-xs text-slate-500">{row.paymentDate ? `${formatDate(row.paymentDate)} ${formatTime(row.paymentDate)}` : "-"}</p>
                          <p className="text-xs text-slate-500">By: {row.createdByUser?.fullName ?? "-"}</p>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <button aria-label="View details" className="rounded-lg border border-slate-300 p-2 text-slate-700 hover:bg-slate-50" onClick={() => setSelectedPurchase(row)} type="button">
                              <Eye className="h-4 w-4" />
                            </button>
                            <button aria-label="Edit purchase" className="rounded-lg border border-slate-300 p-2 text-slate-700 hover:bg-slate-50" onClick={() => onEditClick(row)} title="Edit feature will be available soon" type="button">
                              <MoreVertical className="h-4 w-4" />
                            </button>
                            <button aria-label="Delete purchase" className="rounded-lg border border-rose-200 p-2 text-rose-600 hover:bg-rose-50" onClick={() => onDeleteClick(row)} title="Delete feature will be available soon" type="button">
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 p-4">
              <p className="text-sm text-slate-600">Showing page {page} with {filteredRows.length} row(s)</p>
              <div className="flex items-center gap-2">
                <select className="h-10" value={pageSize} onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setPage(1);
                }}>
                  {[10, 20, 50].map((size) => (
                    <option key={size} value={size}>
                      {size} / page
                    </option>
                  ))}
                </select>
                <button className="rounded-xl border border-slate-300 px-3 py-2 text-sm disabled:opacity-50" disabled={!canGoPrev} onClick={() => setPage((p) => Math.max(1, p - 1))} type="button">
                  Previous
                </button>
                <button className="rounded-xl border border-slate-300 px-3 py-2 text-sm disabled:opacity-50" disabled={!canGoNext} onClick={() => setPage((p) => p + 1)} type="button">
                  Next
                </button>
              </div>
            </div>
          </>
        ) : null}
      </section>

      <PurchaseModal
        isOpen={openNewPurchase}
        onClose={() => setOpenNewPurchase(false)}
        onCreate={createPurchase.mutateAsync}
        isSaving={createPurchase.isPending}
        plants={plants}
        vendors={vendors}
        materials={materials}
        enqueuePurchase={enqueuePurchase}
      />
      <PurchaseDetailsDrawer purchase={selectedPurchase} onClose={() => setSelectedPurchase(null)} />
      <DeleteConfirmModal
        purchase={confirmDelete}
        onCancel={() => setConfirmDelete(null)}
        onConfirm={onConfirmDelete}
        isProcessing={deletePurchaseMutation.isPending}
      />

      <button className="onboard-btn-primary fixed bottom-20 right-4 z-20 inline-flex items-center gap-2 md:hidden" onClick={() => setOpenNewPurchase(true)} type="button">
        <Plus className="h-4 w-4" /> New Purchase
      </button>
    </div>
  );
}

function PurchaseModal({
  isOpen,
  onClose,
  onCreate,
  isSaving,
  plants,
  vendors,
  materials,
  enqueuePurchase
}: {
  isOpen: boolean;
  onClose: () => void;
  onCreate: ReturnType<typeof useCreatePurchase>["mutateAsync"];
  isSaving: boolean;
  plants: Array<{ id: string; name: string }>;
  vendors: Array<{ id: string; name: string }>;
  materials: Array<{ id: string; name: string; unit?: { code?: string } }>;
  enqueuePurchase: (payload: Record<string, unknown>) => string;
}) {
  const [formError, setFormError] = useState<string | null>(null);
  const [showNewVendor, setShowNewVendor] = useState(false);
  const [vendorName, setVendorName] = useState("");
  const [vendorMobile, setVendorMobile] = useState("");
  const [vendorGstin, setVendorGstin] = useState("");
  const [vendorAddress, setVendorAddress] = useState("");
  const [vendorError, setVendorError] = useState<string | null>(null);
  const [createdVendorOption, setCreatedVendorOption] = useState<{ id: string; name: string } | null>(null);
  const createVendor = useCreateVendor();

  const [qtyStr, setQtyStr] = useState("");
  const [rateStr, setRateStr] = useState("");
  const [totalValStr, setTotalValStr] = useState("");
  const [pricingSource, setPricingSource] = useState<"rate_qty" | "total_val">("rate_qty");

  const form = useForm<PurchaseFormValues>({
    defaultValues: {
      plantId: plants[0]?.id ?? "",
      vendorId: "",
      materialId: "",
      quantity: undefined,
      rate: undefined,
      totalValue: undefined,
      transportCost: undefined,
      purchaseDate: toISOForInput(),
      paymentStatus: "DUE",
      paidAmount: 0,
      paymentMethod: "",
      invoiceNumber: "",
      notes: "",
      paymentNotes: "",
      cashierId: ""
    }
  });

  const values = form.watch();
  const selectedPlantId = values.plantId;
  const selectedVendorId = values.vendorId;
  const { data: cashiers = [] } = useCashiers(selectedPlantId ? { plantId: selectedPlantId } : undefined);
  const vendorSummaryQuery = useVendorSummary(selectedVendorId);
  const availableAdvance = Number(vendorSummaryQuery.data?.availableAdvance ?? 0);

  const [useAdvance, setUseAdvance] = useState(false);
  const [advanceChoice, setAdvanceChoice] = useState<"DUE" | "PAY_NOW">("DUE");

  useEffect(() => {
    setUseAdvance(false);
    setAdvanceChoice("DUE");
  }, [selectedVendorId]);

  const vendorOptions = createdVendorOption && !vendors.some((vendor) => vendor.id === createdVendorOption.id) ? [createdVendorOption, ...vendors] : vendors;

  useEffect(() => {
    form.setValue("cashierId", "");
  }, [selectedPlantId, form]);

  useEffect(() => {
    if (isOpen) return;
    setShowNewVendor(false);
    setVendorName("");
    setVendorMobile("");
    setVendorGstin("");
    setVendorAddress("");
    setVendorError(null);
    setCreatedVendorOption(null);
    setQtyStr("");
    setRateStr("");
    setTotalValStr("");
    setPricingSource("rate_qty");
    setUseAdvance(false);
    setAdvanceChoice("DUE");
  }, [isOpen]);

  useEffect(() => {
    form.register("quantity", {
      required: "Quantity is required",
      validate: (val) => {
        if (val === undefined || val === null || (val as any) === "") return "Quantity is required";
        const num = Number(val);
        if (Number.isNaN(num) || !Number.isFinite(num)) return "Quantity must be a valid number";
        if (num <= 0) return "Quantity must be greater than 0";
        return true;
      }
    });
    form.register("rate", {
      required: "Rate is required",
      validate: (val) => {
        if (val === undefined || val === null || (val as any) === "") return "Rate is required";
        const num = Number(val);
        if (Number.isNaN(num) || !Number.isFinite(num)) return "Rate must be a valid number";
        if (num < 0) return "Rate cannot be negative";
        return true;
      }
    });
    form.register("totalValue", {
      required: "Total Value is required",
      validate: (val) => {
        if (val === undefined || val === null || (val as any) === "") return "Total Value is required";
        const num = Number(val);
        if (Number.isNaN(num) || !Number.isFinite(num)) return "Total Value must be a valid number";
        if (num < 0) return "Total Value cannot be negative";
        return true;
      }
    });
  }, [form]);

  useEffect(() => {
    if (values.paymentStatus !== "DUE") return;
    form.setValue("paidAmount", 0, { shouldDirty: true, shouldValidate: true });
    form.setValue("paymentMethod", "", { shouldDirty: true, shouldValidate: true });
    form.setValue("paymentNotes", "", { shouldDirty: true, shouldValidate: true });
    form.setValue("cashierId", "", { shouldDirty: true, shouldValidate: true });
  }, [form, values.paymentStatus]);
  const handleQtyChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawVal = e.target.value;
    setQtyStr(rawVal);
    setPricingSource("rate_qty");

    const qty = Number(rawVal);
    if (rawVal.trim() === "" || Number.isNaN(qty) || !Number.isFinite(qty)) {
      form.setValue("quantity", undefined, { shouldDirty: true, shouldValidate: true });
      return;
    }

    form.setValue("quantity", qty, { shouldDirty: true, shouldValidate: true });

    const currentRate = form.getValues("rate");
    if (currentRate !== undefined && currentRate !== null && !Number.isNaN(currentRate) && Number.isFinite(currentRate)) {
      const totalVal = qty * currentRate;
      form.setValue("totalValue", totalVal, { shouldDirty: true, shouldValidate: true });
      setTotalValStr(totalVal.toFixed(2));
    }
  };

  const handleRateChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawVal = e.target.value;
    setRateStr(rawVal);
    setPricingSource("rate_qty");

    const rate = Number(rawVal);
    if (rawVal.trim() === "" || Number.isNaN(rate) || !Number.isFinite(rate)) {
      form.setValue("rate", undefined, { shouldDirty: true, shouldValidate: true });
      return;
    }

    form.setValue("rate", rate, { shouldDirty: true, shouldValidate: true });

    const currentQty = form.getValues("quantity");
    if (currentQty !== undefined && currentQty !== null && !Number.isNaN(currentQty) && Number.isFinite(currentQty)) {
      const totalVal = currentQty * rate;
      form.setValue("totalValue", totalVal, { shouldDirty: true, shouldValidate: true });
      setTotalValStr(totalVal.toFixed(2));
    }
  };

  const handleTotalValChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawVal = e.target.value;
    setTotalValStr(rawVal);
    setPricingSource("total_val");

    const totalVal = Number(rawVal);
    if (rawVal.trim() === "" || Number.isNaN(totalVal) || !Number.isFinite(totalVal)) {
      form.setValue("totalValue", undefined, { shouldDirty: true, shouldValidate: true });
      return;
    }

    form.setValue("totalValue", totalVal, { shouldDirty: true, shouldValidate: true });

    const currentQty = form.getValues("quantity");
    if (currentQty !== undefined && currentQty !== null && !Number.isNaN(currentQty) && Number.isFinite(currentQty) && currentQty > 0) {
      const calculatedRate = totalVal / currentQty;
      form.setValue("rate", calculatedRate, { shouldDirty: true, shouldValidate: true });
      setRateStr(formatRateForInput(calculatedRate));
    }
  };

  const amounts = calculateAmounts(Number(values.quantity), Number(values.rate), Number(values.transportCost));
  const effectivePaid = derivePaidAmount(values.paymentStatus, Number(values.paidAmount), amounts.totalAmount);
  const dueAmount = Math.max(amounts.totalAmount - effectivePaid, 0);
  const plantOptions: SelectOption[] = plants.map((plant) => ({ value: plant.id, label: plant.name }));
  const vendorOptionsForSelect: SelectOption[] = vendorOptions.map((vendor) => ({ value: vendor.id, label: vendor.name }));
  const materialOptions: SelectOption[] = materials.map((material) => ({ value: material.id, label: material.name }));
  const paymentStatusOptions: SelectOption[] = [
    { value: "PAID", label: "Paid" },
    { value: "PARTIAL", label: "Partial" },
    { value: "DUE", label: "Due" }
  ];
  const paymentMethodOptions: SelectOption[] = paymentMethods.map((method) => ({ value: method, label: method }));
  const cashierOptions: SelectOption[] = (cashiers || []).map((c: any) => ({
    value: c.id,
    label: `${c.user?.fullName || "No User"} (${c.plant?.name || "No Plant"})`
  }));

  const handleCreateVendor = async () => {
    setVendorError(null);
    const trimmedName = vendorName.trim();
    const trimmedMobile = vendorMobile.trim();
    const trimmedGstin = vendorGstin.trim().toUpperCase();
    const trimmedAddress = vendorAddress.trim();

    if (!trimmedName) {
      setVendorError("Vendor name is required.");
      return;
    }
    if (trimmedName.length < 2) {
      setVendorError("Vendor name must be at least 2 characters long.");
      return;
    }
    if (trimmedMobile && !vendorMobilePattern.test(trimmedMobile)) {
      setVendorError("Vendor mobile must be a valid 10-digit Indian number starting with 6, 7, 8, or 9.");
      return;
    }
    if (trimmedGstin && !vendorGstinPattern.test(trimmedGstin)) {
      setVendorError("Vendor GSTIN must be a valid 15-character GSTIN.");
      return;
    }

    try {
      const created = await createVendor.mutateAsync({
        name: trimmedName,
        mobile: trimmedMobile || undefined,
        gstin: trimmedGstin || undefined,
        address: trimmedAddress || undefined
      });
      setCreatedVendorOption({ id: created.id, name: created.name });
      form.setValue("vendorId", created.id, { shouldDirty: true, shouldValidate: true });
      setVendorName("");
      setVendorMobile("");
      setVendorGstin("");
      setVendorAddress("");
      setVendorError(null);
      setShowNewVendor(false);
    } catch (error) {
      const mapped = errorMapper(error);
      if (mapped.code === "VALIDATION_ERROR" && mapped.userMessage === "Invalid") {
        if (mapped.field?.includes("mobile")) {
          setVendorError("Vendor mobile must be a valid 10-digit Indian number starting with 6, 7, 8, or 9.");
          return;
        }
        if (mapped.field?.includes("gstin")) {
          setVendorError("Vendor GSTIN must be a valid 15-character GSTIN.");
          return;
        }
        if (mapped.field?.includes("name")) {
          setVendorError("Vendor name must be at least 2 characters long.");
          return;
        }
      }
      setVendorError(getErrorMessage(error, "Unable to create vendor."));
    }
  };

  const isAdvanceApplicable = useAdvance && availableAdvance > 0;
  const advanceApplyAmount = isAdvanceApplicable ? Math.min(availableAdvance, amounts.totalAmount) : 0;
  const remainingAfterAdvance = isAdvanceApplicable ? Math.max(0, amounts.totalAmount - advanceApplyAmount) : amounts.totalAmount;

  const save = form.handleSubmit(async (input) => {
    setFormError(null);

    let effectivePaymentStatus = input.paymentStatus;
    let effectivePaidAmount = derivePaidAmount(input.paymentStatus, Number(input.paidAmount), amounts.totalAmount);

    if (isAdvanceApplicable) {
      if (remainingAfterAdvance === 0) {
        effectivePaymentStatus = "PAID";
        effectivePaidAmount = 0;
      } else {
        if (advanceChoice === "DUE") {
          effectivePaymentStatus = "DUE";
          effectivePaidAmount = 0;
        } else {
          effectivePaymentStatus = "PARTIAL";
          effectivePaidAmount = remainingAfterAdvance;
        }
      }
    }

    const validationError = validatePaymentState(effectivePaymentStatus, effectivePaidAmount, amounts.totalAmount, input.paymentMethod || undefined);
    if (validationError && !isAdvanceApplicable) {
      setFormError(validationError);
      return;
    }

    if (effectivePaidAmount > 0 && !input.cashierId) {
      setFormError("Cashier is required when cash payment amount is greater than 0.");
      return;
    }

    const payload = {
      plantId: input.plantId,
      vendorId: input.vendorId,
      materialId: input.materialId,
      quantity: Number(input.quantity),
      rate: Number(input.rate),
      transportCost: Number(input.transportCost || 0),
      paymentStatus: effectivePaymentStatus,
      paidAmount: effectivePaidAmount,
      idempotencyKey: crypto.randomUUID(),
      ...(isAdvanceApplicable ? { useAdvance: true, advanceApplyAmount } : {}),
      ...(effectivePaidAmount > 0 ? { paymentMethod: input.paymentMethod as PaymentMethod } : {}),
      ...(effectivePaidAmount > 0 ? { paymentDate: new Date(input.purchaseDate).toISOString() } : {}),
      ...(effectivePaidAmount > 0 ? { paymentNotes: input.paymentNotes?.trim() || undefined } : {}),
      ...(effectivePaidAmount > 0 ? { cashierId: input.cashierId || undefined } : {}),
      invoiceNumber: input.invoiceNumber?.trim() || undefined,
      purchaseDate: new Date(input.purchaseDate).toISOString(),
      notes: input.notes?.trim() || undefined
    };

    if (typeof navigator !== "undefined" && !navigator.onLine) {
      enqueuePurchase(payload);
      onClose();
      return;
    }

    try {
      await onCreate(payload);
      onClose();
      setShowNewVendor(false);
      setVendorName("");
      setVendorMobile("");
      setVendorGstin("");
      setVendorAddress("");
      setVendorError(null);
      setCreatedVendorOption(null);
      form.reset({
        plantId: plants[0]?.id ?? "",
        vendorId: "",
        materialId: "",
        quantity: undefined,
        rate: undefined,
        totalValue: undefined,
        transportCost: undefined,
        purchaseDate: toISOForInput(),
        paymentStatus: "DUE",
        paidAmount: 0,
        paymentMethod: "",
        invoiceNumber: "",
        notes: "",
        paymentNotes: "",
        cashierId: ""
      });
      setQtyStr("");
      setRateStr("");
      setTotalValStr("");
      setPricingSource("rate_qty");
    } catch (error) {
      setFormError(getErrorMessage(error, "Unable to create material purchase."));
    }
  });

  if (!isOpen) return null;

  return (
    <div aria-modal="true" className="fixed inset-0 z-40 flex items-end justify-center bg-slate-950/40 p-3 md:items-center md:p-4" role="dialog">
      <section className="max-h-[92vh] w-full max-w-2xl overflow-auto overflow-x-hidden rounded-2xl bg-white p-4 shadow-2xl md:w-full">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-xl font-semibold text-slate-900">New Material Purchase</h3>
          <button className="rounded-xl border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700" onClick={onClose} type="button">Close</button>
        </div>

        {formError ? <ErrorState message={formError} /> : null}

        <form className="grid gap-2 md:grid-cols-2" onSubmit={save}>
          <label className="space-y-1 text-sm">
            <span>Plant</span>
            <Controller
              control={form.control}
              name="plantId"
              rules={{ required: "Plant is required" }}
              render={({ field }) => (
                <PurchaseInlineSelect
                  value={field.value ?? ""}
                  onChange={field.onChange}
                  options={plantOptions}
                  placeholder="Select Plant"
                  required
                />
              )}
            />
          </label>
          <div className="space-y-2">
            <label className="space-y-1 text-sm">
              <span>Vendor</span>
              <Controller
                control={form.control}
                name="vendorId"
                rules={{ required: "Vendor is required" }}
                render={({ field }) => (
                  <PurchaseInlineSelect
                    value={field.value ?? ""}
                    onChange={field.onChange}
                    options={vendorOptionsForSelect}
                    placeholder="Select Vendor"
                    required
                  />
                )}
              />
            </label>
            <button
              className="w-full rounded-xl border border-[#C2410C] px-4 py-2 text-sm font-medium text-[#C2410C] md:w-auto"
              onClick={() => {
                setShowNewVendor((current) => !current);
                setVendorError(null);
              }}
              type="button"
            >
              {showNewVendor ? "Use Existing Vendor" : "Add Vendor"}
            </button>
          </div>
          {showNewVendor ? (
            <div className="grid gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 md:col-span-2 md:grid-cols-2">
              {vendorError ? <div className="md:col-span-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{vendorError}</div> : null}
              <label className="space-y-1 text-sm">
                <span>Vendor Name</span>
                <input value={vendorName} onChange={(e) => setVendorName(e.target.value)} placeholder="Enter vendor name" />
              </label>
              <label className="space-y-1 text-sm">
                <span>Mobile (Optional)</span>
                <input value={vendorMobile} onChange={(e) => setVendorMobile(e.target.value)} placeholder="Enter mobile number" />
              </label>
              <label className="space-y-1 text-sm">
                <span>GSTIN (Optional)</span>
                <input value={vendorGstin} onChange={(e) => setVendorGstin(e.target.value)} placeholder="Enter GSTIN" />
              </label>
              <label className="space-y-1 text-sm">
                <span>Address (Optional)</span>
                <input value={vendorAddress} onChange={(e) => setVendorAddress(e.target.value)} placeholder="Enter address" />
              </label>
              <div className="flex justify-end md:col-span-2">
                <button
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
                  disabled={createVendor.isPending}
                  onClick={handleCreateVendor}
                  type="button"
                >
                  {createVendor.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                  {createVendor.isPending ? "Adding vendor..." : "Save Vendor"}
                </button>
              </div>
            </div>
          ) : null}
          <label className="space-y-1 text-sm">
            <span>Material</span>
            <Controller
              control={form.control}
              name="materialId"
              rules={{ required: "Material is required" }}
              render={({ field }) => (
                <PurchaseInlineSelect
                  value={field.value ?? ""}
                  onChange={field.onChange}
                  options={materialOptions}
                  placeholder="Select Material"
                  required
                />
              )}
            />
          </label>
          <label className="space-y-1 text-sm">
            <span>Purchase Date</span>
            <input type="datetime-local" {...form.register("purchaseDate", { required: "Purchase date is required" })} />
          </label>

          {/* Pricing Row: Quantity, Rate, Total Value */}
          <div className="col-span-1 md:col-span-2 grid grid-cols-1 lg:grid-cols-3 gap-3 border border-slate-200 bg-slate-50/50 p-3.5 rounded-xl">
            <label className="space-y-1 text-sm">
              <span>Quantity</span>
              <input
                placeholder="Enter quantity"
                step="0.001"
                type="number"
                value={qtyStr}
                onChange={handleQtyChange}
              />
            </label>
            <label className="space-y-1 text-sm">
              <span>Rate (₹)</span>
              <input
                placeholder="Enter rate"
                step="0.0001"
                type="number"
                value={rateStr}
                onChange={handleRateChange}
              />
            </label>
            <label className="space-y-1 text-sm">
              <span>Total Value (₹)</span>
              <input
                placeholder="Enter total value"
                step="0.01"
                type="number"
                value={totalValStr}
                onChange={handleTotalValChange}
              />
            </label>
            <div className="lg:col-span-3 flex items-center gap-2 rounded-lg border border-blue-100 bg-blue-50/60 p-2 text-xs text-blue-700">
              <span className="shrink-0 font-medium">ℹ️ Info:</span>
              <span>You can edit Quantity, Rate, or Total Value. Other pricing values will be calculated automatically.</span>
            </div>
          </div>

          <label className="space-y-1 text-sm">
            <span>Transport Cost (₹)</span>
            <input placeholder="Enter transport cost" step="0.01" type="number" {...form.register("transportCost", { valueAsNumber: true, min: { value: 0, message: "Transport cost cannot be negative" } })} />
          </label>
          <label className="space-y-1 text-sm">
            <span>Invoice Number</span>
            <input placeholder="Enter invoice number" {...form.register("invoiceNumber")} />
          </label>

          {/* Vendor Advance Banner & Options */}
          {availableAdvance > 0 ? (
            <div className="md:col-span-2 rounded-2xl border border-amber-200 bg-amber-50/70 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-amber-800">Advance Available</span>
                  <p className="text-lg font-bold text-amber-900 font-mono">{formatCurrency(availableAdvance)}</p>
                </div>
                <label className="flex items-center gap-2 cursor-pointer bg-white px-3 py-1.5 rounded-xl border border-amber-300 text-xs font-bold text-amber-900 shadow-sm">
                  <input
                    type="checkbox"
                    className="rounded border-amber-400 text-amber-600 focus:ring-amber-500 h-4 w-4"
                    checked={useAdvance}
                    onChange={(e) => setUseAdvance(e.target.checked)}
                  />
                  <span>Use Advance</span>
                </label>
              </div>

              {useAdvance && remainingAfterAdvance > 0 ? (
                <div className="space-y-2 pt-2 border-t border-amber-200/60">
                  <p className="text-xs font-semibold text-amber-900">
                    Advance Used {formatCurrency(advanceApplyAmount)}. Choose how to handle remaining {formatCurrency(remainingAfterAdvance)}:
                  </p>
                  <div className="flex flex-wrap gap-3">
                    <label className="flex items-center gap-2 text-xs font-semibold text-amber-900 cursor-pointer">
                      <input
                        type="radio"
                        name="advanceSplit"
                        value="DUE"
                        checked={advanceChoice === "DUE"}
                        onChange={() => setAdvanceChoice("DUE")}
                      />
                      <span>Keep {formatCurrency(remainingAfterAdvance)} as Due</span>
                    </label>
                    <label className="flex items-center gap-2 text-xs font-semibold text-amber-900 cursor-pointer">
                      <input
                        type="radio"
                        name="advanceSplit"
                        value="PAY_NOW"
                        checked={advanceChoice === "PAY_NOW"}
                        onChange={() => setAdvanceChoice("PAY_NOW")}
                      />
                      <span>Pay {formatCurrency(remainingAfterAdvance)} Now</span>
                    </label>
                  </div>
                </div>
              ) : null}
            </div>
          ) : null}

          {/* Settlement Breakdown Card */}
          <div className="md:col-span-2">
            <SettlementSummaryCard
              totalAmount={amounts.totalAmount}
              advanceApplied={isAdvanceApplicable ? advanceApplyAmount : 0}
              paidOrReceivedNow={isAdvanceApplicable ? (remainingAfterAdvance > 0 && advanceChoice === "PAY_NOW" ? remainingAfterAdvance : 0) : effectivePaid}
              remainingDue={isAdvanceApplicable ? (remainingAfterAdvance > 0 && advanceChoice === "DUE" ? remainingAfterAdvance : 0) : dueAmount}
              mode="PURCHASE"
            />
          </div>

          {!isAdvanceApplicable ? (
            <>
              <label className="space-y-1 text-sm">
                <span>Payment Status</span>
                <Controller
                  control={form.control}
                  name="paymentStatus"
                  rules={{ required: true }}
                  render={({ field }) => (
                    <PurchaseInlineSelect
                      value={field.value ?? ""}
                      onChange={(value) => field.onChange(value as PaymentStatus)}
                      options={paymentStatusOptions}
                      placeholder="Select payment status"
                    />
                  )}
                />
              </label>
              {values.paymentStatus === "PARTIAL" ? (
                <label className="space-y-1 text-sm">
                  <span>Paid Amount (₹)</span>
                  <input
                    key="paid-amount-editable"
                    placeholder="Enter paid amount"
                    step="0.01"
                    type="number"
                    {...form.register("paidAmount", { valueAsNumber: true, min: { value: 0, message: "Paid amount cannot be negative" } })}
                  />
                </label>
              ) : (
                <label className="space-y-1 text-sm">
                  <span>Paid Amount (₹)</span>
                  <input key="paid-amount-readonly" disabled value={effectivePaid.toFixed(2)} />
                </label>
              )}
            </>
          ) : null}

          {((!isAdvanceApplicable && (values.paymentStatus === "PAID" || values.paymentStatus === "PARTIAL")) || (isAdvanceApplicable && remainingAfterAdvance > 0 && advanceChoice === "PAY_NOW")) ? (
            <>
              <label className="space-y-1 text-sm">
                <span>Payment Method</span>
                <Controller
                  control={form.control}
                  name="paymentMethod"
                  rules={{ required: "Payment method is required" }}
                  render={({ field }) => (
                    <PurchaseInlineSelect
                      value={field.value ?? ""}
                      onChange={(value) => field.onChange(value as PaymentMethod)}
                      options={paymentMethodOptions}
                      placeholder="Select Payment Method"
                      required
                    />
                  )}
                />
              </label>

              <label className="space-y-1 text-sm">
                <span>Cashier</span>
                <Controller
                  control={form.control}
                  name="cashierId"
                  rules={{ required: "Cashier is required" }}
                  render={({ field }) => (
                    <PurchaseInlineSelect
                      value={field.value ?? ""}
                      onChange={field.onChange}
                      options={cashierOptions}
                      placeholder="Select Cashier"
                      required
                    />
                  )}
                />
              </label>
            </>
          ) : null}
          <label className="space-y-1 text-sm md:col-span-2">
            <span>Notes</span>
            <textarea className="md:col-span-2" placeholder="Enter notes" {...form.register("notes")} />
          </label>
          <label className="space-y-1 text-sm md:col-span-2">
            <span>Payment Notes</span>
            <textarea className="md:col-span-2" placeholder="Enter payment notes" {...form.register("paymentNotes")} />
          </label>

          <div className="md:col-span-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
            <p className="text-xs text-slate-500">Material Amount: <span className="font-semibold text-slate-900">{formatCurrency(amounts.materialAmount)}</span></p>
            <p className="mt-1 text-xs text-slate-500">Transport: <span className="font-semibold text-slate-900">{formatCurrency(amounts.transportAmount)}</span></p>
            <p className="mt-1 text-sm font-semibold text-slate-900">Total: {formatCurrency(amounts.totalAmount)}</p>
            <p className="mt-1 text-xs text-emerald-600">Paid: {formatCurrency(effectivePaid)}</p>
            <p className="mt-1 text-xs text-rose-600">Due: {formatCurrency(dueAmount)}</p>
          </div>

          <p className="md:col-span-2 text-xs text-rose-600">{form.formState.errors.plantId?.message || form.formState.errors.vendorId?.message || form.formState.errors.materialId?.message || form.formState.errors.quantity?.message || form.formState.errors.rate?.message || form.formState.errors.totalValue?.message || form.formState.errors.purchaseDate?.message || form.formState.errors.paymentMethod?.message || ""}</p>

          <div className="md:col-span-2 flex justify-end gap-2">
            <button className="onboard-btn-secondary" onClick={onClose} type="button">Cancel</button>
            <button className="onboard-btn-primary inline-flex items-center gap-2" disabled={isSaving} type="submit">
              {isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />} {isSaving ? "Saving..." : "Save Purchase"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

function PurchaseDetailsDrawer({ purchase, onClose }: { purchase: PurchaseRow | null; onClose: () => void }) {
  if (!purchase) return null;
  return (
    <div aria-modal="true" className="fixed inset-0 z-40 flex justify-end bg-slate-950/40" role="dialog">
      <section className="h-full w-full max-w-md overflow-auto bg-white p-4 shadow-2xl">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-lg font-semibold text-slate-900">Purchase Details</h3>
          <button className="rounded-xl border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700" onClick={onClose} type="button">Close</button>
        </div>
        <div className="space-y-3 text-sm">
          <DetailRow label="Vendor" value={purchase.vendor?.name ?? "-"} />
          <DetailRow label="Material" value={purchase.material?.name ?? "-"} />
          <DetailRow label="Plant" value={purchase.plant?.name ?? "-"} />
          <DetailRow label="Quantity" value={`${formatQuantity(purchase.quantity)} ${purchase.material?.unit?.code ?? ""}`.trim()} />
          <DetailRow label="Invoice" value={purchase.invoiceNumber || "-"} />
          <DetailRow label="Purchase Date" value={`${formatDate(purchase.purchaseDate)} ${formatTime(purchase.purchaseDate)}`} />
          <DetailRow label="Total" value={formatCurrency(toNumber(purchase.totalAmount))} />
          <DetailRow label="Paid" tone="success" value={formatCurrency(getSettledAmount(purchase))} />
          <DetailRow label="Due" tone="danger" value={formatCurrency(getDueAmount(purchase))} />
          <DetailRow label="Status" value={formatPurchaseStatus(purchase)} />
          <DetailRow label="How Paid" value={formatHowPaid(purchase)} />
          <DetailRow label="Payment Method" value={purchase.paymentMethod ?? "-"} />
          <DetailRow label="Payment Timestamp" value={purchase.paymentDate ? `${formatDate(purchase.paymentDate)} ${formatTime(purchase.paymentDate)}` : "-"} />
          <DetailRow label="Cashier" value={purchase.cashier ? `${purchase.cashier.name} (${purchase.cashier.user?.fullName || "No User"})` : "-"} />
          <DetailRow label="Recorded By" value={purchase.createdByUser?.fullName ?? "-"} />
          <DetailRow label="Created By" value={purchase.createdByUser?.fullName ?? "-"} />
          <DetailRow label="Created At" value={purchase.createdAt ? `${formatDate(purchase.createdAt)} ${formatTime(purchase.createdAt)}` : "-"} />
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <p className="text-xs font-medium text-slate-500">Payment Notes</p>
            <p className="mt-1 text-sm text-slate-700">{purchase.paymentNotes || "No payment notes"}</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <p className="text-xs font-medium text-slate-500">Notes</p>
            <p className="mt-1 text-sm text-slate-700">{purchase.notes || "No notes"}</p>
          </div>
        </div>
      </section>
    </div>
  );
}

function DeleteConfirmModal({
  purchase,
  onCancel,
  onConfirm,
  isProcessing
}: {
  purchase: PurchaseRow | null;
  onCancel: () => void;
  onConfirm: (reason: string) => void;
  isProcessing: boolean;
}) {
  const [reason, setReason] = useState("");

  useEffect(() => {
    if (purchase) {
      setReason("");
    }
  }, [purchase]);

  if (!purchase) return null;

  const isSubmitDisabled = !reason.trim() || isProcessing;

  return (
    <div aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4" role="dialog">
      <section className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl flex flex-col max-h-[90vh]">
        <div className="flex items-start gap-3">
          <div className="rounded-full bg-rose-100 p-2 text-rose-600 shrink-0"><AlertTriangle className="h-5 w-5" /></div>
          <div>
            <h3 className="text-lg font-semibold text-slate-900">Delete Material Purchase?</h3>
            <p className="mt-1 text-sm text-slate-600">This action will reverse all stock additions and vendor financials associated with this purchase.</p>
          </div>
        </div>
        <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700 space-y-2 overflow-y-auto">
          <div className="flex justify-between py-1 border-b border-slate-100">
            <span className="font-medium text-slate-500">Vendor</span>
            <span className="font-semibold text-slate-900">{purchase.vendor?.name ?? "-"}</span>
          </div>
          <div className="flex justify-between py-1 border-b border-slate-100">
            <span className="font-medium text-slate-500">Material</span>
            <span className="font-semibold text-slate-900">{purchase.material?.name ?? "-"}</span>
          </div>
          <div className="flex justify-between py-1 border-b border-slate-100">
            <span className="font-medium text-slate-500">Quantity</span>
            <span className="font-semibold text-slate-900">{formatQuantity(purchase.quantity)} {purchase.material?.unit?.code ?? purchase.material?.unit?.name ?? ""}</span>
          </div>
          <div className="flex justify-between py-1 border-b border-slate-100">
            <span className="font-medium text-slate-500">Total Amount</span>
            <span className="font-semibold text-slate-900">{formatCurrency(toNumber(purchase.totalAmount))}</span>
          </div>
          <div className="flex justify-between py-1">
            <span className="font-medium text-slate-500">Payment Status</span>
            <StatusBadge status={purchase.paymentStatus} />
          </div>
        </div>
        <div className="mt-4 space-y-1.5">
          <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider">
            Reason for Deletion <span className="text-rose-500">*</span>
          </label>
          <textarea
            className="w-full min-h-[80px] rounded-xl border border-slate-300 p-3 text-sm focus:border-rose-500 focus:ring-1 focus:ring-rose-500 outline-none resize-none"
            placeholder="Provide a reason for deleting this purchase (required)..."
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            disabled={isProcessing}
            maxLength={1000}
          />
        </div>
        <div className="mt-5 flex justify-end gap-2 shrink-0">
          <button className="onboard-btn-secondary" onClick={onCancel} disabled={isProcessing} type="button">Cancel</button>
          <button
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-50 transition-colors"
            onClick={() => onConfirm(reason)}
            disabled={isSubmitDisabled}
            type="button"
          >
            {isProcessing ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            {isProcessing ? "Deleting..." : "Confirm Delete"}
          </button>
        </div>
      </section>
    </div>
  );
}

function PurchaseInlineSelect({
  value,
  onChange,
  options,
  placeholder,
  required
}: {
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  placeholder: string;
  required?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const selected = options.find((option) => option.value === value);

  useEffect(() => {
    const onPointerDown = (event: MouseEvent) => {
      if (!rootRef.current) return;
      if (!rootRef.current.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, []);

  return (
    <div ref={rootRef} className="relative">
      {required ? <input required value={value} readOnly className="sr-only" tabIndex={-1} aria-hidden="true" /> : null}
      <button
        type="button"
        className="flex min-h-11 w-full items-center justify-between rounded-lg border border-slate-300 bg-white px-3 py-2 text-left text-sm"
        onClick={() => setOpen((current) => !current)}
        aria-haspopup="listbox"
        aria-expanded={open}
      >
        <span className={value ? "text-slate-900" : "text-slate-400"}>{selected?.label || placeholder}</span>
        <ChevronDown className={`h-4 w-4 text-slate-500 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open ? (
        <div className="absolute left-0 right-0 top-[calc(100%+6px)] z-30 max-h-60 overflow-auto rounded-lg border border-slate-200 bg-white shadow-lg">
          {options.map((option) => (
            <button
              key={`${option.value}-${option.label}`}
              type="button"
              className={`block w-full px-3 py-2 text-left text-sm hover:bg-slate-50 ${option.value === value ? "bg-slate-50 font-medium text-slate-900" : "text-slate-700"}`}
              onClick={() => {
                onChange(option.value);
                setOpen(false);
              }}
            >
              {option.label}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function KpiCard({
  icon,
  label,
  value,
  note,
  accentColor = "",
  valueClassName = "text-slate-900",
  bgClass = "bg-white"
}: {
  icon: ReactNode;
  label: string;
  value: string;
  note: string;
  accentColor?: string;
  valueClassName?: string;
  bgClass?: string;
}) {
  return (
    <article className={`relative overflow-hidden rounded-2xl border border-slate-200 ${bgClass} p-6 pl-7 min-h-[124px] shadow-sm hover:shadow-md transition flex flex-col justify-between space-y-3`}>
      {accentColor ? <div className={`absolute left-0 top-0 bottom-0 w-1.5 ${accentColor}`} /> : null}
      <div className="flex items-center gap-3.5">
        <div className="rounded-2xl bg-white/90 p-3 shadow-sm flex-shrink-0 border border-slate-100">{icon}</div>
        <div className="min-w-0">
          <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-600 truncate">{label}</p>
          <p className={`text-2xl sm:text-3xl font-extrabold tracking-tight truncate mt-0.5 ${valueClassName}`}>{value}</p>
        </div>
      </div>
      <p className="text-xs text-slate-500 font-medium truncate pt-1 border-t border-slate-100/60">{note}</p>
    </article>
  );
}

function DetailRow({ label, value, tone = "default" }: { label: string; value: string; tone?: "default" | "success" | "danger" }) {
  const className = tone === "success" ? "text-emerald-600" : tone === "danger" ? "text-rose-600" : "text-slate-900";
  return (
    <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-3 py-2">
      <span className="text-xs font-medium text-slate-500">{label}</span>
      <span className={`text-sm font-semibold ${className}`}>{value}</span>
    </div>
  );
}

function StatusBadge({ status }: { status: PaymentStatus }) {
  const cls = status === "PAID" ? "bg-emerald-100 text-emerald-700" : status === "PARTIAL" ? "bg-amber-100 text-amber-700" : "bg-rose-100 text-rose-700";
  return <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${cls}`}>{status}</span>;
}


function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return new Intl.DateTimeFormat("en-IN", { day: "2-digit", month: "2-digit", year: "numeric" }).format(date);
}

function formatTime(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return new Intl.DateTimeFormat("en-IN", { hour: "2-digit", minute: "2-digit", hour12: false }).format(date);
}

function formatCurrency(value: number) {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(value);
}

function formatQuantity(value: string | number) {
  const num = Number(value);
  if (!Number.isFinite(num)) return String(value ?? "-");
  return num.toFixed(3);
}
