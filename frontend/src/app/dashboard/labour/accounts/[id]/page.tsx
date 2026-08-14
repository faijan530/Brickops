"use client";

import { useEffect, useState, useRef } from "react";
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
  Calendar,
  MoreVertical,
  RotateCcw,
  Eye,
  ExternalLink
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

  // Reversal feature states
  const [reverseTarget, setReverseTarget] = useState<LabourLedgerDto | null>(null);
  const [reverseType, setReverseType] = useState<"WORK" | "PAYMENT" | null>(null);
  const [reverseReason, setReverseReason] = useState("");
  const [reversing, setReversing] = useState(false);
  const [reverseError, setReverseError] = useState<string | null>(null);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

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

  // --- Reversal handler ---
  const openReverseModal = (item: LabourLedgerDto, type: "WORK" | "PAYMENT") => {
    setReverseTarget(item);
    setReverseType(type);
    setReverseReason("");
    setReverseError(null);
    setOpenMenuId(null);
  };

  const closeReverseModal = () => {
    if (reversing) return;
    setReverseTarget(null);
    setReverseType(null);
    setReverseReason("");
    setReverseError(null);
  };

  const handleReverse = async () => {
    if (!reverseTarget || !reverseType || reverseReason.trim().length < 3) return;
    setReversing(true);
    setReverseError(null);
    try {
      if (reverseType === "WORK") {
        await labourApi.reverseWorkEntry(reverseTarget.referenceId!, reverseReason.trim());
        setSuccessMsg("Work entry reversed successfully. Labour balance has been updated.");
      } else {
        await labourApi.reversePayment(reverseTarget.referenceId!, reverseReason.trim());
        setSuccessMsg("Payment reversed successfully. Labour and Cashier balances have been updated.");
      }
      closeReverseModal();
      fetchLabourDetails();
      setTimeout(() => setSuccessMsg(null), 6000);
    } catch (err: any) {
      const msg = err?.response?.data?.message || err?.message || "Unable to reverse this transaction. Please try again.";
      if (msg.includes("already reversed")) {
        setReverseError("This transaction has already been reversed.");
      } else {
        setReverseError(msg);
      }
    } finally {
      setReversing(false);
    }
  };

  // Close action menu on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpenMenuId(null);
      }
    };
    if (openMenuId) document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [openMenuId]);

  // Helper: is a ledger row's original transaction reversed?
  const isRowReversed = (item: LabourLedgerDto) => {
    return item.referenceId ? reversedRefIds.has(item.referenceId) : false;
  };

  // Helper: is a ledger row a reversal entry?
  const isReversalEntry = (item: LabourLedgerDto) => {
    return item.entryType === "WORK_REVERSAL" || item.entryType === "PAYMENT_REVERSAL";
  };

  // Quick reason suggestions
  const workReversalReasons = ["Duplicate entry", "Wrong work recorded", "Wrong labourer", "Wrong amount"];
  const paymentReversalReasons = ["Payment entered twice", "Wrong amount", "Wrong labourer", "Cashier entry error"];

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

      {/* Success Toast */}
      {successMsg ? (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex items-center justify-between shadow-sm animate-in fade-in slide-in-from-top-2 duration-300">
          <div className="flex items-center gap-2">
            <CheckCircle className="h-5 w-5 text-emerald-600 flex-shrink-0" />
            <span className="font-medium">{successMsg}</span>
          </div>
          <button onClick={() => setSuccessMsg(null)} className="p-1 text-emerald-600 hover:text-emerald-800 rounded-lg">
            <X className="h-4 w-4" />
          </button>
        </div>
      ) : null}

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
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3" ref={menuRef}>
            {filteredLedger.length > 0 ? (
              filteredLedger.map((item) => {
                const bal = formatLabourBalance(item.balanceAfter);
                const workAmt = parseFloat(String(item.workAmount)) || 0;
                const paidAmt = parseFloat(String(item.paidAmount)) || 0;
                const reversed = isRowReversed(item);
                const isReversal = isReversalEntry(item);

                return (
                  <div
                    key={item.id}
                    className={`p-4 rounded-xl border shadow-sm hover:shadow-md space-y-2.5 transition ${
                      reversed
                        ? "bg-slate-50/60 border-slate-200 border-l-4 border-l-slate-300"
                        : isReversal
                          ? "bg-purple-50/30 border-purple-200/60 border-l-4 border-l-purple-400"
                          : "bg-white hover:bg-slate-50/70 border-slate-200 border-l-4 border-l-[#7A1F2B]"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className={`text-xs font-bold ${reversed ? "text-slate-400" : "text-slate-900"}`}>{formatDate(item.transactionDate)}</span>
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-bold ${
                            item.entryType === "WORK"
                              ? "bg-blue-100 text-blue-800"
                              : item.entryType === "PAYMENT"
                                ? "bg-emerald-100 text-emerald-800"
                                : item.entryType === "OPENING_BALANCE"
                                  ? "bg-purple-100 text-purple-800"
                                  : item.entryType === "WORK_REVERSAL"
                                    ? "bg-purple-100 text-purple-800"
                                    : "bg-amber-100 text-amber-800"
                          }`}
                        >
                          {item.entryType.replace(/_/g, " ")}
                        </span>
                        {reversed ? (
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-200 text-slate-600">REVERSED</span>
                        ) : null}
                      </div>

                      {/* Action Menu */}
                      <div className="relative flex-shrink-0">
                        <button
                          type="button"
                          aria-label={`Actions for transaction on ${formatDate(item.transactionDate)}`}
                          onClick={() => setOpenMenuId(openMenuId === item.id ? null : item.id)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition"
                        >
                          <MoreVertical className="h-4 w-4" />
                        </button>
                        {openMenuId === item.id ? (
                          <div className="absolute right-0 mt-1 w-52 bg-white rounded-xl border border-slate-200 shadow-lg py-1 z-20 text-xs font-medium text-slate-700">
                            <button
                              type="button"
                              className="w-full px-3 py-2.5 text-left hover:bg-slate-50 flex items-center gap-2"
                              onClick={() => setOpenMenuId(null)}
                            >
                              <Eye className="h-3.5 w-3.5 text-slate-400" />
                              <span>View Details</span>
                            </button>
                            {isReversal && item.reversalOfLedgerId ? (
                              <button
                                type="button"
                                className="w-full px-3 py-2.5 text-left hover:bg-slate-50 flex items-center gap-2 text-slate-600"
                                onClick={() => setOpenMenuId(null)}
                              >
                                <ExternalLink className="h-3.5 w-3.5 text-slate-400" />
                                <span>View Original Transaction</span>
                              </button>
                            ) : null}
                            {!reversed && !isReversal && item.entryType === "WORK" ? (
                              <button
                                type="button"
                                className="w-full px-3 py-2.5 text-left hover:bg-rose-50 text-rose-600 flex items-center gap-2 border-t border-slate-100 font-semibold"
                                onClick={() => openReverseModal(item, "WORK")}
                              >
                                <RotateCcw className="h-3.5 w-3.5" />
                                <span>Reverse Work Entry</span>
                              </button>
                            ) : null}
                            {!reversed && !isReversal && item.entryType === "PAYMENT" ? (
                              <button
                                type="button"
                                className="w-full px-3 py-2.5 text-left hover:bg-rose-50 text-rose-600 flex items-center gap-2 border-t border-slate-100 font-semibold"
                                onClick={() => openReverseModal(item, "PAYMENT")}
                              >
                                <RotateCcw className="h-3.5 w-3.5" />
                                <span>Reverse Payment</span>
                              </button>
                            ) : null}
                          </div>
                        ) : null}
                      </div>
                    </div>

                    {item.remarks ? <p className={`text-xs p-2 rounded-lg border border-slate-100 ${reversed ? "text-slate-400 bg-slate-50" : "text-slate-700 bg-white"}`}>{item.remarks}</p> : null}

                    {item.entryType === "PAYMENT" || item.entryType === "PAYMENT_REVERSAL" ? (
                      <p className={`text-xs ${reversed ? "text-slate-400" : "text-slate-600"}`}>
                        <span className="font-semibold text-slate-500">Cashier:</span> {item.cashierName || "Direct / Admin"}
                      </p>
                    ) : null}

                    <div className="grid grid-cols-3 gap-2 text-xs pt-1 border-t border-slate-200/60">
                      <div>
                        <span className="text-slate-500 block">Work</span>
                        <span className={`${reversed ? "text-slate-400 line-through" : workAmt < 0 ? "font-bold text-rose-600" : "font-semibold text-slate-900"}`}>
                          {workAmt !== 0 ? formatCurrency(workAmt) : "-"}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-500 block">Paid</span>
                        <span className={`${reversed ? "text-slate-400 line-through" : paidAmt < 0 ? "font-bold text-rose-600" : "font-semibold text-emerald-600"}`}>
                          {paidAmt !== 0 ? formatCurrency(paidAmt) : "-"}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-500 block">Balance</span>
                        <span className={`font-bold ${reversed ? "text-slate-400" : bal.colorClass}`}>{bal.text}</span>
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
          <div className="overflow-x-auto" ref={menuRef}>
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
                  <th className="py-3.5 px-3 text-center w-12">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredLedger.length > 0 ? (
                  filteredLedger.map((item) => {
                    const reversed = isRowReversed(item);
                    const isReversal = isReversalEntry(item);
                    return (
                      <tr
                        key={item.id}
                        className={`transition ${
                          reversed
                            ? "bg-slate-50/50 hover:bg-slate-50"
                            : isReversal
                              ? "bg-purple-50/20 hover:bg-purple-50/40"
                              : "hover:bg-slate-50/80"
                        }`}
                      >
                        <td className={`py-3.5 px-4 font-medium ${reversed ? "text-slate-400" : "text-slate-900"}`}>{formatDate(item.transactionDate)}</td>
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span
                              className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold ${
                                item.entryType === "WORK"
                                  ? "bg-blue-50 text-blue-700"
                                  : item.entryType === "PAYMENT"
                                    ? "bg-emerald-50 text-emerald-700"
                                    : item.entryType === "OPENING_BALANCE"
                                      ? "bg-purple-50 text-purple-700"
                                      : item.entryType === "WORK_REVERSAL"
                                        ? "bg-purple-100 text-purple-800"
                                        : "bg-amber-100 text-amber-800"
                              }`}
                            >
                              {item.entryType.replace(/_/g, " ")}
                            </span>
                            {reversed ? (
                              <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-slate-200 text-slate-600">REVERSED</span>
                            ) : null}
                          </div>
                        </td>
                        <td className={`py-3.5 px-4 ${reversed ? "text-slate-400" : "text-slate-700"}`}>{item.remarks || "-"}</td>
                        <td className={`py-3.5 px-4 font-medium text-xs ${reversed ? "text-slate-400" : "text-slate-600"}`}>
                          {item.cashierName || (item.entryType === "PAYMENT" || item.entryType === "PAYMENT_REVERSAL" ? "Direct / Admin" : "-")}
                        </td>
                        <td className="py-3.5 px-4 text-right font-medium">
                          {(() => {
                            const amt = parseFloat(String(item.workAmount || 0));
                            if (amt === 0) return "-";
                            return <span className={`${reversed ? "text-slate-400 line-through" : amt < 0 ? "text-rose-600 font-bold" : "text-slate-900"}`}>{formatCurrency(amt)}</span>;
                          })()}
                        </td>
                        <td className="py-3.5 px-4 text-right font-medium">
                          {(() => {
                            const amt = parseFloat(String(item.paidAmount || 0));
                            if (amt === 0) return "-";
                            return <span className={`${reversed ? "text-slate-400 line-through" : amt < 0 ? "text-rose-600 font-bold" : "text-emerald-600"}`}>{formatCurrency(amt)}</span>;
                          })()}
                        </td>
                        <td className="py-3.5 px-4 text-right font-bold">
                          {(() => {
                            const bal = formatLabourBalance(item.balanceAfter);
                            return <span className={reversed ? "text-slate-400" : bal.colorClass}>{bal.text}</span>;
                          })()}
                        </td>
                        <td className={`py-3.5 px-4 text-right text-xs ${reversed ? "text-slate-400" : "text-slate-500"}`}>
                          {item.createdByUser?.fullName || "-"}
                        </td>
                        <td className="py-3.5 px-3 text-center">
                          <div className="relative inline-block">
                            <button
                              type="button"
                              aria-label={`Actions for transaction on ${formatDate(item.transactionDate)}`}
                              onClick={() => setOpenMenuId(openMenuId === item.id ? null : item.id)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition"
                            >
                              <MoreVertical className="h-4 w-4" />
                            </button>
                            {openMenuId === item.id ? (
                              <div className="absolute right-0 mt-1 w-52 bg-white rounded-xl border border-slate-200 shadow-lg py-1 z-20 text-xs font-medium text-slate-700">
                                <button
                                  type="button"
                                  className="w-full px-3 py-2.5 text-left hover:bg-slate-50 flex items-center gap-2"
                                  onClick={() => setOpenMenuId(null)}
                                >
                                  <Eye className="h-3.5 w-3.5 text-slate-400" />
                                  <span>View Details</span>
                                </button>
                                {isReversal && item.reversalOfLedgerId ? (
                                  <button
                                    type="button"
                                    className="w-full px-3 py-2.5 text-left hover:bg-slate-50 flex items-center gap-2 text-slate-600"
                                    onClick={() => setOpenMenuId(null)}
                                  >
                                    <ExternalLink className="h-3.5 w-3.5 text-slate-400" />
                                    <span>View Original Transaction</span>
                                  </button>
                                ) : null}
                                {!reversed && !isReversal && item.entryType === "WORK" ? (
                                  <button
                                    type="button"
                                    className="w-full px-3 py-2.5 text-left hover:bg-rose-50 text-rose-600 flex items-center gap-2 border-t border-slate-100 font-semibold"
                                    onClick={() => openReverseModal(item, "WORK")}
                                  >
                                    <RotateCcw className="h-3.5 w-3.5" />
                                    <span>Reverse Work Entry</span>
                                  </button>
                                ) : null}
                                {!reversed && !isReversal && item.entryType === "PAYMENT" ? (
                                  <button
                                    type="button"
                                    className="w-full px-3 py-2.5 text-left hover:bg-rose-50 text-rose-600 flex items-center gap-2 border-t border-slate-100 font-semibold"
                                    onClick={() => openReverseModal(item, "PAYMENT")}
                                  >
                                    <RotateCcw className="h-3.5 w-3.5" />
                                    <span>Reverse Payment</span>
                                  </button>
                                ) : null}
                              </div>
                            ) : null}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={9} className="py-8 text-center text-slate-400">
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
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white rounded-2xl shadow-xl max-w-md w-full border border-slate-200 animate-in fade-in zoom-in duration-150 flex flex-col overflow-hidden" style={{ maxHeight: 'calc(100dvh - 1.5rem)' }}>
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
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white rounded-2xl shadow-xl max-w-md w-full border border-slate-200 animate-in fade-in zoom-in duration-150 flex flex-col overflow-hidden" style={{ maxHeight: 'calc(100dvh - 1.5rem)' }}>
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

      {/* Safe Reversal Confirmation Modal */}
      {reverseTarget && reverseType ? (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white rounded-2xl shadow-xl max-w-lg w-full border border-slate-200 animate-in fade-in zoom-in duration-150 flex flex-col overflow-hidden" style={{ maxHeight: 'calc(100dvh - 1.5rem)' }}>
            
            {/* Modal Header */}
            <div className="p-4 sm:p-5 border-b border-rose-100 flex items-center justify-between bg-rose-50/60 flex-shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-rose-100 text-rose-700 rounded-xl">
                  <RotateCcw className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-base sm:text-lg font-bold text-slate-900">
                    {reverseType === "WORK" ? "Reverse Work Entry" : "Reverse Labour Payment"}
                  </h2>
                  <p className="text-xs text-slate-500">Create an opposite contra-entry to correct financial records</p>
                </div>
              </div>
              <button 
                onClick={closeReverseModal} 
                disabled={reversing}
                className="p-1 text-slate-400 hover:text-slate-600 rounded-lg disabled:opacity-50"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-4 sm:p-6 space-y-4 overflow-y-auto flex-1">
              {reverseError ? (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
                  <AlertCircle className="h-4 w-4 flex-shrink-0" />
                  <span>{reverseError}</span>
                </div>
              ) : null}

              {/* Transaction Summary Card */}
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-2 text-xs">
                <div className="font-semibold text-slate-700 border-b border-slate-200/80 pb-1.5 flex justify-between items-center">
                  <span>Target Transaction Summary</span>
                  <span className="text-[11px] font-normal text-slate-500">{formatDate(reverseTarget.transactionDate)}</span>
                </div>
                <div className="grid grid-cols-2 gap-2 text-slate-600">
                  <div>
                    <span className="text-slate-400 block text-[11px]">Labourer</span>
                    <span className="font-semibold text-slate-800">{labour.name}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[11px]">Entry Type</span>
                    <span className="font-semibold text-slate-800">{reverseTarget.entryType.replace(/_/g, " ")}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[11px]">
                      {reverseType === "WORK" ? "Work Amount" : "Payment Amount"}
                    </span>
                    <span className="font-bold text-rose-600">
                      {formatCurrency(reverseType === "WORK" ? reverseTarget.workAmount : reverseTarget.paidAmount)}
                    </span>
                  </div>
                  {reverseType === "PAYMENT" ? (
                    <div>
                      <span className="text-slate-400 block text-[11px]">Cashier Account</span>
                      <span className="font-medium text-slate-800">{reverseTarget.cashierName || "Direct / Admin"}</span>
                    </div>
                  ) : (
                    <div>
                      <span className="text-slate-400 block text-[11px]">Created By</span>
                      <span className="font-medium text-slate-800">{reverseTarget.createdByUser?.fullName || "-"}</span>
                    </div>
                  )}
                </div>
                {reverseTarget.remarks ? (
                  <div className="pt-1.5 border-t border-slate-200/60">
                    <span className="text-slate-400 text-[11px]">Original Remarks: </span>
                    <span className="text-slate-700 italic">{reverseTarget.remarks}</span>
                  </div>
                ) : null}
              </div>


              {/* Mandatory Reason Input */}
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-slate-700">
                  Reason for Reversal <span className="text-rose-600">*</span>
                </label>
                <textarea
                  rows={2}
                  value={reverseReason}
                  onChange={(e) => setReverseReason(e.target.value)}
                  placeholder="Provide audit reason (e.g. Duplicate entry, wrong amount recorded)..."
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-[#7A1F2B] focus:border-[#7A1F2B]"
                  required
                />
                
                {/* Quick suggestion pills */}
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  <span className="text-[11px] text-slate-400 mr-1">Suggestions:</span>
                  {(reverseType === "WORK" ? workReversalReasons : paymentReversalReasons).map((reason) => (
                    <button
                      key={reason}
                      type="button"
                      onClick={() => setReverseReason(reason)}
                      className="px-2 py-0.5 text-[11px] font-medium bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg transition"
                    >
                      {reason}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="p-4 bg-slate-50 border-t border-slate-100 flex items-center justify-end gap-3 flex-shrink-0">
              <button
                type="button"
                onClick={closeReverseModal}
                disabled={reversing}
                className="px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-200 rounded-xl transition disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleReverse}
                disabled={reversing || reverseReason.trim().length < 3}
                className="px-5 py-2 text-sm font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-xl shadow-sm transition disabled:opacity-50 inline-flex items-center gap-2"
              >
                {reversing ? (
                  <span>Reversing...</span>
                ) : (
                  <>
                    <RotateCcw className="h-4 w-4" />
                    <span>Confirm Reversal</span>
                  </>
                )}
              </button>
            </div>

          </div>
        </div>
      ) : null}
    </div>
  );
}
