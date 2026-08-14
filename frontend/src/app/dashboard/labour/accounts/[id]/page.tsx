"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  Users,
  BadgeIndianRupee,
  Receipt,
  Plus,
  Edit,
  AlertCircle,
  CheckCircle,
  X,
  FileText,
  Filter,
  ChevronDown,
  Calendar
} from "lucide-react";
import { labourApi, labourCategoryApi, extractCategoryList, LabourDto, LabourLedgerDto, LabourEntryMode } from "@/modules/labour/api";
import { DatePreset, isDateInPresetRange } from "@/modules/labour/utils";
import { apiClient } from "@/services/api/client";

function formatCurrency(amount: string | number | undefined | null) {
  if (amount === undefined || amount === null) return "₹0";
  const num = typeof amount === "string" ? parseFloat(amount) : amount;
  if (isNaN(num)) return "₹0";
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0
  }).format(num);
}

function formatDate(dateStr?: string) {
  if (!dateStr) return "-";
  const d = new Date(dateStr);
  return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

function formatLabourBalance(amount: string | number | undefined | null) {
  if (amount === undefined || amount === null) return { text: "₹0", isAdvance: false, type: "SETTLED" as const, colorClass: "text-slate-900" };
  const num = typeof amount === "string" ? parseFloat(amount) : amount;
  if (isNaN(num)) return { text: "₹0", isAdvance: false, type: "SETTLED" as const, colorClass: "text-slate-900" };

  if (num < 0) {
    const absVal = Math.abs(num);
    const formatted = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(absVal);
    return { text: `Adv ${formatted}`, isAdvance: true, type: "ADVANCE" as const, colorClass: "text-emerald-700 font-bold" };
  } else if (num > 0) {
    const formatted = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(num);
    return { text: formatted, isAdvance: false, type: "OUTSTANDING" as const, colorClass: "text-rose-700 font-bold" };
  }
  return { text: "₹0", isAdvance: false, type: "SETTLED" as const, colorClass: "text-slate-900 font-bold" };
}

export default function LabourAccountDetailPage() {
  const params = useParams();
  const router = useRouter();
  const labourId = params.id as string;

  const [labour, setLabour] = useState<LabourDto | null>(null);
  const [ledger, setLedger] = useState<LabourLedgerDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<"CARD" | "TABLE">("TABLE");
  const [ledgerFilter, setLedgerFilter] = useState<"ALL" | "WORK" | "PAYMENT">("ALL");
  const [datePreset, setDatePreset] = useState<DatePreset>("ALL");
  const [customStartDate, setCustomStartDate] = useState("");
  const [customEndDate, setCustomEndDate] = useState("");
  const [showReversed, setShowReversed] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined" && window.innerWidth < 768) {
      setViewMode("CARD");
    }
  }, []);

  const [showWorkModal, setShowWorkModal] = useState(false);
  const [showPayModal, setShowPayModal] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [categories, setCategories] = useState<Array<{ id: string; name: string }>>([]);
  const [cashiers, setCashiers] = useState<Array<{ id: string; user?: { fullName: string } }>>([]);

  const [workForm, setWorkForm] = useState({
    entryMode: "DAY_WISE" as LabourEntryMode,
    customWorkAmount: "",
    categoryId: "",
    workType: "FULL_DAY" as "FULL_DAY" | "HALF_DAY" | "QUARTER_DAY" | "CUSTOM",
    rate: "",
    calculatedAmount: "",
    finalAmount: "",
    remarks: "",
    workDate: new Date().toISOString().split("T")[0]
  });

  const [payForm, setPayForm] = useState({
    amount: "",
    paymentMethod: "CASH" as const,
    cashierId: "",
    remarks: "",
    paymentDate: new Date().toISOString().split("T")[0]
  });

  useEffect(() => {
    if (labourId) {
      fetchLabourDetails();
      fetchAuxiliaryData();
    }
  }, [labourId]);

  const fetchAuxiliaryData = async () => {
    try {
      try {
        const catRes = await labourCategoryApi.listCategories({ status: "ACTIVE", pageSize: 200 });
        const catList = extractCategoryList(catRes);
        setCategories(catList);
        if (catList.length > 0) setWorkForm((prev) => ({ ...prev, categoryId: prev.categoryId || catList[0].id }));
      } catch (_e) { }

      try {
        const cashRes = await apiClient.get("/cashiers");
        if (cashRes.data?.data) {
          const cashList = Array.isArray(cashRes.data.data) ? cashRes.data.data : cashRes.data.data.items || [];
          setCashiers(cashList);
          if (cashList.length > 0) setPayForm((prev) => ({ ...prev, cashierId: prev.cashierId || cashList[0].id }));
        }
      } catch (_e) { }
    } catch (_e) { }
  };

  const fetchLabourDetails = async () => {
    setLoading(true);
    setError(null);
    try {
      const [labourRes, ledgerRes] = await Promise.all([
        labourApi.getLabourById(labourId),
        labourApi.getLedger(labourId, { page: 1, pageSize: 100 })
      ]);

      if (labourRes.success && labourRes.data) {
        setLabour(labourRes.data);
        const defCatId = labourRes.data.defaultLabourCategoryId || labourRes.data.defaultCategoryId;
        if (defCatId) {
          setWorkForm((prev) => ({ ...prev, categoryId: defCatId }));
        }
        if (labourRes.data.defaultDailyRate) {
          const rateVal = String(labourRes.data.defaultDailyRate);
          setWorkForm((prev) => ({ ...prev, rate: rateVal, calculatedAmount: rateVal, finalAmount: rateVal }));
        }
      }
      if (ledgerRes.success && ledgerRes.data) {
        setLedger(ledgerRes.data.items || []);
      }
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || "Failed to load labour account");
    } finally {
      setLoading(false);
    }
  };

  const handleWorkTypeChange = (type: "FULL_DAY" | "HALF_DAY" | "QUARTER_DAY" | "CUSTOM", rateStr: string) => {
    const rate = parseFloat(rateStr) || 0;
    let calc = rate;
    if (type === "HALF_DAY") calc = rate * 0.5;
    else if (type === "QUARTER_DAY") calc = rate * 0.25;
    const calcStr = calc.toFixed(2);
    setWorkForm((prev) => ({
      ...prev,
      workType: type,
      rate: rateStr,
      calculatedAmount: calcStr,
      finalAmount: calcStr
    }));
  };

  const handleWorkSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!workForm.categoryId) {
      setModalError("Please select a work category.");
      return;
    }
    setSubmitting(true);
    setModalError(null);
    try {
      const isCustom = workForm.entryMode === "CUSTOM_WORK";
      const finalVal = isCustom ? parseFloat(workForm.customWorkAmount) || 0 : parseFloat(workForm.finalAmount) || 0;

      const res = await labourApi.createWorkEntry({
        plantId: labour!.plantId,
        labourId: labour!.id,
        workDate: workForm.workDate,
        categoryId: workForm.categoryId,
        entryMode: workForm.entryMode,
        workType: isCustom ? "CUSTOM" : workForm.workType,
        rate: isCustom ? 0 : parseFloat(workForm.rate) || 0,
        calculatedAmount: isCustom ? finalVal : parseFloat(workForm.calculatedAmount) || 0,
        finalAmount: finalVal,
        remarks: workForm.remarks || undefined
      });
      if (res.success) {
        setShowWorkModal(false);
        fetchLabourDetails();
      }
    } catch (err: any) {
      setModalError(err?.response?.data?.message || err?.message || "Failed to create work entry.");
    } finally {
      setSubmitting(false);
    }
  };

  const handlePaySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(payForm.amount);
    if (!amt || amt <= 0) {
      setModalError("Payment amount must be greater than 0.");
      return;
    }
    if (!payForm.cashierId) {
      setModalError("Please select a cashier.");
      return;
    }
    setSubmitting(true);
    setModalError(null);
    try {
      const res = await labourApi.createPayment({
        plantId: labour!.plantId,
        labourId: labour!.id,
        paymentDate: payForm.paymentDate,
        amount: amt,
        paymentMethod: payForm.paymentMethod,
        cashierId: payForm.cashierId || undefined,
        remarks: payForm.remarks || undefined
      });
      if (res.success) {
        setShowPayModal(false);
        setPayForm((prev) => ({ ...prev, amount: "", remarks: "" }));
        fetchLabourDetails();
      }
    } catch (err: any) {
      setModalError(err?.response?.data?.message || err?.message || "Failed to record payment.");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="p-6 space-y-6 animate-pulse">
        <div className="h-6 w-36 bg-slate-200 rounded"></div>
        <div className="h-32 bg-slate-200 rounded-2xl"></div>
        <div className="h-64 bg-slate-200 rounded-2xl"></div>
      </div>
    );
  }

  if (error || !labour) {
    return (
      <div className="p-6">
        <Link href="/dashboard/labour/accounts" className="inline-flex items-center gap-2 text-sm text-slate-500 hover:text-slate-900 mb-4">
          <ArrowLeft className="h-4 w-4" /> Back to Labour Accounts
        </Link>
        <div className="p-6 bg-red-50 border border-red-200 rounded-2xl text-red-700 text-sm flex items-center gap-2">
          <AlertCircle className="h-5 w-5 flex-shrink-0" />
          <span>{error || "Labourer not found"}</span>
        </div>
      </div>
    );
  }

  const summary = labour.accountSummary;

  const reversedRefIds = new Set(
    ledger
      .filter((i) => i.entryType === "WORK_REVERSAL" || i.entryType === "PAYMENT_REVERSAL")
      .map((i) => i.referenceId)
      .filter(Boolean)
  );

  const filteredLedger = ledger.filter((item) => {
    if (!showReversed) {
      if (item.entryType === "WORK_REVERSAL" || item.entryType === "PAYMENT_REVERSAL") {
        return false;
      }
      if (item.referenceId && reversedRefIds.has(item.referenceId)) {
        return false;
      }
    }
    if (ledgerFilter === "WORK" && item.entryType !== "WORK" && item.entryType !== "WORK_REVERSAL") {
      return false;
    }
    if (ledgerFilter === "PAYMENT" && item.entryType !== "PAYMENT" && item.entryType !== "PAYMENT_REVERSAL") {
      return false;
    }
    return isDateInPresetRange(item.transactionDate, datePreset, customStartDate, customEndDate);
  });

  return (
    <div className="p-6 space-y-6">
      {/* Back Link */}
      <Link href="/dashboard/labour/accounts" className="inline-flex items-center gap-2 text-sm font-medium text-slate-500 hover:text-slate-900 transition">
        <ArrowLeft className="h-4 w-4" /> Back to Labour Accounts
      </Link>

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold text-slate-900">{labour.name}</h1>
            <span
              className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${labour.status === "ACTIVE"
                ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                : "bg-slate-100 text-slate-600 border border-slate-200"
                }`}
            >
              {labour.status}
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Mobile: {labour.mobile || "N/A"} • Default Rate: {formatCurrency(labour.defaultDailyRate)}/day
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => {
              setModalError(null);
              setShowWorkModal(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#7A1F2B] hover:bg-[#621822] rounded-xl shadow-sm transition"
          >
            <Plus className="h-4 w-4" /> Add Work Entry
          </button>
          <button
            onClick={() => {
              setModalError(null);
              setShowPayModal(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-xl shadow-sm transition"
          >
            <BadgeIndianRupee className="h-4 w-4 text-emerald-600" /> Record Payment
          </button>
        </div>
      </div>

      {/* Account Financial Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-200 border-l-4 border-l-purple-600 shadow-sm hover:shadow-md transition">
          <p className="text-xs font-semibold uppercase text-slate-500">Opening Balance</p>
          <p className="text-xl font-bold text-slate-900 mt-1">{formatCurrency(summary?.openingBalance || labour.openingBalance)}</p>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 border-l-4 border-l-blue-600 shadow-sm hover:shadow-md transition">
          <p className="text-xs font-semibold uppercase text-slate-500">Total Work Amount</p>
          <p className="text-xl font-bold text-slate-900 mt-1">
            {formatCurrency(
              (parseFloat(String(summary?.openingBalance || labour.openingBalance || 0)) || 0) +
              (parseFloat(String(summary?.totalWorkAmount || 0)) || 0)
            )}
          </p>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 border-l-4 border-l-emerald-600 shadow-sm hover:shadow-md transition">
          <p className="text-xs font-semibold uppercase text-slate-500">Total Paid Amount</p>
          <p className="text-xl font-bold text-emerald-600 mt-1">{formatCurrency(summary?.totalPaidAmount)}</p>
        </div>

        {(() => {
          const bal = formatLabourBalance(summary?.currentOutstanding);
          return (
            <div className="bg-white p-4 rounded-xl border border-slate-200 border-l-4 border-l-rose-600 shadow-sm hover:shadow-md transition">
              <p className="text-xs font-semibold uppercase text-slate-500">{bal.type === "ADVANCE" ? "Advance Balance" : bal.type === "SETTLED" ? "Account Status" : "Outstanding Balance"}</p>
              <p className={`text-xl font-bold mt-1 ${bal.colorClass}`}>{bal.text}</p>
            </div>
          );
        })()}
      </div>

      {/* Account Ledger Statement */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden p-4 sm:p-6 space-y-4">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-slate-900">Account Ledger Statement</h2>
            <p className="text-xs text-slate-500 mt-0.5">Chronological list of all work entries, payments and balance updates</p>
          </div>

          <div className="w-full flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5">
            {/* Date Range Selector */}
            <div className="relative w-full sm:w-auto inline-flex items-center">
              <Calendar className="absolute left-3 h-4 w-4 text-slate-400 pointer-events-none" />
              <select
                value={datePreset}
                onChange={(e) => setDatePreset(e.target.value as DatePreset)}
                className="w-full sm:w-auto h-10 pl-9 pr-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 hover:bg-white hover:border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#7A1F2B] cursor-pointer transition"
              >
                <option value="ALL">All Time</option>
                <option value="TODAY">Today</option>
                <option value="THIS_WEEK">This Week</option>
                <option value="THIS_MONTH">This Month</option>
                <option value="CUSTOM">Custom Range</option>
              </select>
            </div>

            {datePreset === "CUSTOM" ? (
              <div className="w-full sm:w-auto flex flex-col sm:flex-row items-stretch sm:items-center gap-2 text-xs">
                <input
                  type="date"
                  value={customStartDate}
                  onChange={(e) => setCustomStartDate(e.target.value)}
                  className="w-full sm:w-auto h-10 px-3 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-700 hover:bg-white focus:ring-2 focus:ring-[#7A1F2B] outline-none transition"
                />
                <span className="text-slate-400 font-medium text-xs text-center">to</span>
                <input
                  type="date"
                  value={customEndDate}
                  onChange={(e) => setCustomEndDate(e.target.value)}
                  className="w-full sm:w-auto h-10 px-3 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-700 hover:bg-white focus:ring-2 focus:ring-[#7A1F2B] outline-none transition"
                />
              </div>
            ) : null}

            {/* Entry Type Filter */}
            <div className="relative w-full sm:w-auto inline-flex items-center">
              <Filter className="absolute left-3 h-4 w-4 text-slate-400 pointer-events-none" />
              <select
                value={ledgerFilter}
                onChange={(e) => setLedgerFilter(e.target.value as "ALL" | "WORK" | "PAYMENT")}
                className="w-full sm:w-auto h-10 pl-9 pr-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 hover:bg-white hover:border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#7A1F2B] cursor-pointer transition"
              >
                <option value="ALL">All Transactions</option>
                <option value="WORK">Work Entries Only</option>
                <option value="PAYMENT">Payment Entries Only</option>
              </select>
            </div>

            {/* Show Reversed Checkbox Toggle */}
            <label className="w-full sm:w-auto h-10 px-3.5 inline-flex items-center justify-between sm:justify-start gap-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 hover:bg-white hover:border-slate-300 transition cursor-pointer select-none">
              <span className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={showReversed}
                  onChange={(e) => setShowReversed(e.target.checked)}
                  className="rounded border-slate-300 text-[#7A1F2B] focus:ring-[#7A1F2B] h-4 w-4 cursor-pointer"
                />
                <span>Show Reversed</span>
              </span>
            </label>

            {/* Cards vs Table Switcher Toggle */}
            <div className="w-full sm:w-auto h-10 p-1 inline-flex items-center bg-slate-100/80 border border-slate-200 rounded-xl flex-shrink-0">
              <button
                type="button"
                onClick={() => setViewMode("CARD")}
                className={`flex-1 sm:flex-none h-full px-4 text-xs font-bold rounded-lg transition ${viewMode === "CARD" ? "bg-white text-[#7A1F2B] shadow-sm" : "text-slate-600 hover:text-slate-900"
                  }`}
              >
                Cards
              </button>
              <button
                type="button"
                onClick={() => setViewMode("TABLE")}
                className={`flex-1 sm:flex-none h-full px-4 text-xs font-bold rounded-lg transition ${viewMode === "TABLE" ? "bg-white text-[#7A1F2B] shadow-sm" : "text-slate-600 hover:text-slate-900"
                  }`}
              >
                Table
              </button>
            </div>
          </div>
        </div>

        {viewMode === "CARD" ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {filteredLedger.length > 0 ? (
              filteredLedger.map((item) => {
                const bal = formatLabourBalance(item.balanceAfter);
                const workAmt = parseFloat(String(item.workAmount)) || 0;
                const paidAmt = parseFloat(String(item.paidAmount)) || 0;

                return (
                  <div key={item.id} className="p-4 bg-white hover:bg-slate-50/70 rounded-xl border border-slate-200 border-l-4 border-l-[#7A1F2B] shadow-sm hover:shadow-md space-y-2.5 transition">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-slate-900">{formatDate(item.transactionDate)}</span>
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-bold ${item.entryType === "WORK"
                            ? "bg-blue-100 text-blue-800"
                            : item.entryType === "PAYMENT"
                              ? "bg-emerald-100 text-emerald-800"
                              : item.entryType === "OPENING_BALANCE"
                                ? "bg-purple-100 text-purple-800"
                                : "bg-rose-100 text-rose-800"
                            }`}
                        >
                          {item.entryType.replace("_", " ")}
                        </span>
                      </div>
                      <span className="text-xs text-slate-500">By {item.createdByUser?.fullName || "-"}</span>
                    </div>

                    {item.remarks ? <p className="text-xs text-slate-700 bg-white p-2 rounded-lg border border-slate-100">{item.remarks}</p> : null}

                    {item.entryType === "PAYMENT" || item.entryType === "PAYMENT_REVERSAL" ? (
                      <p className="text-xs text-slate-600">
                        <span className="font-semibold text-slate-500">Cashier:</span> {item.cashierName || "Direct / Admin"}
                      </p>
                    ) : null}

                    <div className="grid grid-cols-3 gap-2 text-xs pt-1 border-t border-slate-200/60">
                      <div>
                        <span className="text-slate-500 block">Work</span>
                        <span className={workAmt < 0 ? "font-bold text-rose-600" : "font-semibold text-slate-900"}>
                          {workAmt !== 0 ? formatCurrency(workAmt) : "-"}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-500 block">Paid</span>
                        <span className={paidAmt < 0 ? "font-bold text-rose-600" : "font-semibold text-emerald-600"}>
                          {paidAmt !== 0 ? formatCurrency(paidAmt) : "-"}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-500 block">Balance</span>
                        <span className={`font-bold ${bal.colorClass}`}>{bal.text}</span>
                      </div>
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="col-span-full py-8 text-center text-slate-400 text-sm">
                No transactions found for the selected filter.
              </div>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-semibold uppercase text-slate-500 bg-slate-50">
                  <th className="py-3.5 px-4">Date</th>
                  <th className="py-3.5 px-4">Type</th>
                  <th className="py-3.5 px-4">Details</th>
                  <th className="py-3.5 px-4">Cashier</th>
                  <th className="py-3.5 px-4 text-right">Work Amount (₹)</th>
                  <th className="py-3.5 px-4 text-right">Paid Amount (₹)</th>
                  <th className="py-3.5 px-4 text-right">Balance (₹)</th>
                  <th className="py-3.5 px-4 text-right">Created By</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredLedger.length > 0 ? (
                  filteredLedger.map((item) => (
                    <tr key={item.id} className="hover:bg-slate-50/80 transition">
                      <td className="py-3.5 px-4 font-medium text-slate-900">{formatDate(item.transactionDate)}</td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold ${item.entryType === "WORK"
                            ? "bg-blue-50 text-blue-700"
                            : item.entryType === "PAYMENT"
                              ? "bg-emerald-50 text-emerald-700"
                              : item.entryType === "OPENING_BALANCE"
                                ? "bg-purple-50 text-purple-700"
                                : "bg-rose-50 text-rose-700"
                            }`}
                        >
                          {item.entryType.replace("_", " ")}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-slate-700">{item.remarks || "-"}</td>
                      <td className="py-3.5 px-4 text-slate-600 font-medium text-xs">
                        {item.cashierName || (item.entryType === "PAYMENT" || item.entryType === "PAYMENT_REVERSAL" ? "Direct / Admin" : "-")}
                      </td>
                      <td className="py-3.5 px-4 text-right font-medium">
                        {(() => {
                          const amt = parseFloat(String(item.workAmount || 0));
                          if (amt === 0) return "-";
                          return <span className={amt < 0 ? "text-rose-600 font-bold" : "text-slate-900"}>{formatCurrency(amt)}</span>;
                        })()}
                      </td>
                      <td className="py-3.5 px-4 text-right font-medium">
                        {(() => {
                          const amt = parseFloat(String(item.paidAmount || 0));
                          if (amt === 0) return "-";
                          return <span className={amt < 0 ? "text-rose-600 font-bold" : "text-emerald-600"}>{formatCurrency(amt)}</span>;
                        })()}
                      </td>
                      <td className="py-3.5 px-4 text-right font-bold">
                        {(() => {
                          const bal = formatLabourBalance(item.balanceAfter);
                          return <span className={bal.colorClass}>{bal.text}</span>;
                        })()}
                      </td>
                      <td className="py-3.5 px-4 text-right text-xs text-slate-500">
                        {item.createdByUser?.fullName || "-"}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={8} className="py-8 text-center text-slate-400">
                      No ledger transactions recorded yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Quick Add Work Modal */}
      {showWorkModal ? (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-xl max-w-md w-full border border-slate-200 animate-in fade-in zoom-in duration-150 my-auto max-h-[calc(100vh-2rem)] flex flex-col overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-slate-100 flex items-center justify-between bg-slate-50 flex-shrink-0">
              <div>
                <h2 className="text-base sm:text-lg font-bold text-slate-900">Add Work Entry for {labour.name}</h2>
                <p className="text-xs text-slate-500">Select entry mode</p>
              </div>
              <button onClick={() => setShowWorkModal(false)} className="p-1 text-slate-400 hover:text-slate-600 rounded-lg">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleWorkSubmit} className="flex flex-col flex-1 min-h-0 overflow-hidden">
              <div className="p-4 sm:p-6 space-y-4 overflow-y-auto flex-1">
                {modalError ? (
                  <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
                    <AlertCircle className="h-4 w-4 flex-shrink-0" />
                    <span>{modalError}</span>
                  </div>
                ) : null}

                {/* Mode Toggle Button Group */}
                <div className="inline-flex p-1 bg-slate-100 rounded-xl border border-slate-200 w-full">
                  <button
                    type="button"
                    onClick={() => setWorkForm((prev) => ({ ...prev, entryMode: "DAY_WISE" }))}
                    className={`flex-1 py-1.5 text-xs font-semibold rounded-lg transition ${workForm.entryMode === "DAY_WISE" ? "bg-white text-[#7A1F2B] shadow-sm" : "text-slate-600 hover:text-slate-900"
                      }`}
                  >
                    Day Wise
                  </button>
                  <button
                    type="button"
                    onClick={() => setWorkForm((prev) => ({ ...prev, entryMode: "CUSTOM_WORK" }))}
                    className={`flex-1 py-1.5 text-xs font-semibold rounded-lg transition ${workForm.entryMode === "CUSTOM_WORK" ? "bg-white text-[#7A1F2B] shadow-sm" : "text-slate-600 hover:text-slate-900"
                      }`}
                  >
                    Custom Work
                  </button>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Work Date *</label>
                  <input
                    type="date"
                    value={workForm.workDate}
                    onChange={(e) => setWorkForm({ ...workForm, workDate: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-[#7A1F2B]"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Work Category *</label>
                  <select
                    value={workForm.categoryId}
                    onChange={(e) => setWorkForm({ ...workForm, categoryId: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-[#7A1F2B]"
                    required
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>

                {workForm.entryMode === "DAY_WISE" ? (
                  <>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Work Type *</label>
                      <div className="grid grid-cols-4 gap-2">
                        {(["FULL_DAY", "HALF_DAY", "QUARTER_DAY", "CUSTOM"] as const).map((type) => (
                          <button
                            key={type}
                            type="button"
                            onClick={() => handleWorkTypeChange(type, workForm.rate)}
                            className={`py-2 text-xs font-semibold rounded-xl border transition ${workForm.workType === type
                              ? "bg-[#7A1F2B] text-white border-[#7A1F2B]"
                              : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                              }`}
                          >
                            {type === "CUSTOM" ? "Other" : type.replace("_", " ")}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Rate (₹/Day) *</label>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          value={workForm.rate}
                          onChange={(e) => handleWorkTypeChange(workForm.workType, e.target.value)}
                          className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-[#7A1F2B]"
                          required
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Final Amount (₹) *</label>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          value={workForm.finalAmount}
                          onChange={(e) => setWorkForm({ ...workForm, finalAmount: e.target.value })}
                          className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-[#7A1F2B]"
                          required
                        />
                      </div>
                    </div>
                  </>
                ) : (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Work Amount (₹) *</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0.01"
                      placeholder="e.g. 1200"
                      value={workForm.customWorkAmount}
                      onChange={(e) => setWorkForm({ ...workForm, customWorkAmount: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-300 font-bold text-slate-900 rounded-xl text-base focus:ring-2 focus:ring-[#7A1F2B]"
                      required
                    />
                    <p className="text-[11px] text-slate-500 mt-1">Direct task-based payable amount (e.g. tractor loading or challi stacking).</p>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {workForm.entryMode === "CUSTOM_WORK" ? "Description / Work Details" : "Remarks"}
                  </label>
                  <input
                    type="text"
                    placeholder={workForm.entryMode === "CUSTOM_WORK" ? "e.g. Loaded 3 tractors @ ₹400 each" : "Optional remarks..."}
                    value={workForm.remarks}
                    onChange={(e) => setWorkForm({ ...workForm, remarks: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-[#7A1F2B]"
                  />
                </div>
              </div>

              <div className="p-4 border-t border-slate-100 bg-white flex items-center justify-end gap-3 flex-shrink-0">
                <button
                  type="button"
                  onClick={() => setShowWorkModal(false)}
                  className="px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100 rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 text-sm font-semibold text-white bg-[#7A1F2B] hover:bg-[#621822] rounded-xl shadow-sm disabled:opacity-50"
                >
                  {submitting ? "Saving..." : "Save Work Entry"}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {/* Quick Record Payment Modal */}
      {showPayModal ? (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-xl max-w-md w-full border border-slate-200 animate-in fade-in zoom-in duration-150 my-auto max-h-[calc(100vh-2rem)] flex flex-col overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-slate-100 flex items-center justify-between bg-slate-50 flex-shrink-0">
              <h2 className="text-base sm:text-lg font-bold text-slate-900">Record Payment to {labour.name}</h2>
              <button onClick={() => setShowPayModal(false)} className="p-1 text-slate-400 hover:text-slate-600 rounded-lg">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handlePaySubmit} className="flex flex-col flex-1 min-h-0 overflow-hidden">
              <div className="p-4 sm:p-6 space-y-4 overflow-y-auto flex-1">
                {modalError ? (
                  <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
                    <AlertCircle className="h-4 w-4 flex-shrink-0" />
                    <span>{modalError}</span>
                  </div>
                ) : null}

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Payment Date *</label>
                  <input
                    type="date"
                    value={payForm.paymentDate}
                    onChange={(e) => setPayForm({ ...payForm, paymentDate: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-[#7A1F2B]"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Payment Amount (₹) *</label>
                  <input
                    type="number"
                    step="0.01"
                    min="1"
                    placeholder="e.g. 1500"
                    value={payForm.amount}
                    onChange={(e) => setPayForm({ ...payForm, amount: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-[#7A1F2B]"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Payment Method *</label>
                  <select
                    value={payForm.paymentMethod}
                    onChange={(e) => setPayForm({ ...payForm, paymentMethod: e.target.value as any })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-[#7A1F2B]"
                    required
                  >
                    <option value="CASH">Cash</option>
                    <option value="UPI">UPI</option>
                    <option value="BANK_TRANSFER">Bank Transfer</option>
                    <option value="CHEQUE">Cheque</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Cashier Account *</label>
                  <select
                    value={payForm.cashierId}
                    onChange={(e) => setPayForm({ ...payForm, cashierId: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-[#7A1F2B]"
                    required
                  >
                    <option value="">Select Cashier Account...</option>
                    {cashiers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.user?.fullName || `Cashier ${c.id.slice(0, 6)}`}
                      </option>
                    ))}
                  </select>
                  <p className="text-[11px] text-slate-400 mt-1">Cashier selection is required for recording payments.</p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Remarks</label>
                  <input
                    type="text"
                    placeholder="Optional notes..."
                    value={payForm.remarks}
                    onChange={(e) => setPayForm({ ...payForm, remarks: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-[#7A1F2B]"
                  />
                </div>
              </div>

              {/* Sticky Footer */}
              <div className="p-4 bg-slate-50 border-t border-slate-100 flex items-center justify-end gap-3 flex-shrink-0">
                <button
                  type="button"
                  onClick={() => setShowPayModal(false)}
                  className="px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-200 rounded-xl transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 text-sm font-semibold text-white bg-[#7A1F2B] hover:bg-[#621822] rounded-xl shadow-sm transition disabled:opacity-50"
                >
                  {submitting ? "Saving..." : "Record Payment"}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
