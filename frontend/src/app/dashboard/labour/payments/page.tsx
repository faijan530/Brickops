"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  BadgeIndianRupee,
  Plus,
  Filter,
  RotateCcw,
  Search,
  AlertCircle,
  CheckCircle,
  X,
  Building2,
  Users,
  Calendar,
  ChevronDown
} from "lucide-react";
import { labourApi, LabourDto, LabourPaymentDto, PaymentMethod } from "@/modules/labour/api";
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

export default function LabourPaymentsPage() {
  const [payments, setPayments] = useState<LabourPaymentDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [pageSize] = useState(20);
  const [total, setTotal] = useState(0);

  // Filters
  const [selectedMethod, setSelectedMethod] = useState("");
  const [selectedCashierId, setSelectedCashierId] = useState("");
  const [datePreset, setDatePreset] = useState<DatePreset>("ALL");
  const [customStartDate, setCustomStartDate] = useState("");
  const [customEndDate, setCustomEndDate] = useState("");
  const [showReversed, setShowReversed] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Auxiliary data
  const [plants, setPlants] = useState<Array<{ id: string; name: string }>>([]);
  const [labours, setLabours] = useState<LabourDto[]>([]);
  const [cashiers, setCashiers] = useState<Array<{ id: string; user?: { fullName: string } }>>([]);

  // Record Payment Modal
  const [showPayModal, setShowPayModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  const [payForm, setPayForm] = useState({
    plantId: "",
    labourId: "",
    paymentDate: new Date().toISOString().split("T")[0],
    amount: "",
    paymentMethod: "CASH" as PaymentMethod,
    cashierId: "",
    remarks: ""
  });

  // Reversal Modal
  const [reversalTarget, setReversalTarget] = useState<LabourPaymentDto | null>(null);
  const [reversalReason, setReversalReason] = useState("");

  useEffect(() => {
    fetchAuxiliaryData();
  }, []);

  useEffect(() => {
    fetchPayments();
  }, [page, selectedMethod, selectedCashierId]);

  const fetchAuxiliaryData = async () => {
    try {
      const [plantsRes, labRes, cashRes] = await Promise.all([
        apiClient.get("/plants"),
        labourApi.listLabours({ pageSize: 200, status: "ACTIVE" }),
        apiClient.get("/cashiers")
      ]);
      if (plantsRes.data?.data) {
        const pList = Array.isArray(plantsRes.data.data) ? plantsRes.data.data : plantsRes.data.data.items || [];
        setPlants(pList);
        if (pList.length > 0) setPayForm((prev) => ({ ...prev, plantId: pList[0].id }));
      }
      if (labRes.data?.items) {
        setLabours(labRes.data.items);
        if (labRes.data.items.length > 0) setPayForm((prev) => ({ ...prev, labourId: labRes.data.items[0].id }));
      }
      if (cashRes.data?.data) {
        const cList = Array.isArray(cashRes.data.data) ? cashRes.data.data : cashRes.data.data.items || [];
        setCashiers(cList);
        if (cList.length > 0) setPayForm((prev) => ({ ...prev, cashierId: cList[0].id }));
      }
    } catch (_e) { }
  };

  const fetchPayments = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await labourApi.listPayments({
        page,
        pageSize,
        paymentMethod: selectedMethod || undefined,
        cashierId: selectedCashierId || undefined
      });
      if (res.success && res.data) {
        setPayments(res.data.items || []);
        setTotal(res.data.total || 0);
      }
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || "Failed to load payments history");
    } finally {
      setLoading(false);
    }
  };

  const handlePaySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(payForm.amount);
    if (!amt || amt <= 0) {
      setModalError("Payment amount must be greater than 0.");
      return;
    }
    if (!payForm.labourId || !payForm.plantId) {
      setModalError("Please select a labourer and plant.");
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
        plantId: payForm.plantId,
        labourId: payForm.labourId,
        paymentDate: payForm.paymentDate,
        amount: amt,
        paymentMethod: payForm.paymentMethod,
        cashierId: payForm.cashierId || undefined,
        remarks: payForm.remarks || undefined
      });

      if (res.success) {
        setShowPayModal(false);
        setPayForm((prev) => ({ ...prev, amount: "", remarks: "" }));
        fetchPayments();
      }
    } catch (err: any) {
      setModalError(err?.response?.data?.message || err?.message || "Failed to record payment.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleReversalSubmit = async () => {
    if (!reversalTarget || !reversalReason.trim()) return;
    setSubmitting(true);
    try {
      const res = await labourApi.reversePayment(reversalTarget.id, reversalReason.trim());
      if (res.success) {
        setReversalTarget(null);
        setReversalReason("");
        fetchPayments();
      }
    } catch (err: any) {
      setError(err?.response?.data?.message || "Failed to reverse payment.");
    } finally {
      setSubmitting(false);
    }
  };

  const [viewMode, setViewMode] = useState<"CARD" | "TABLE">("TABLE");

  useEffect(() => {
    if (typeof window !== "undefined" && window.innerWidth < 768) {
      setViewMode("CARD");
    }
  }, []);

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900">Labour Payment History</h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">View and record payments made to plant labourers.</p>
        </div>
        <button
          onClick={() => {
            setModalError(null);
            setShowPayModal(true);
          }}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#7A1F2B] hover:bg-[#621822] rounded-xl shadow-sm transition"
        >
          <BadgeIndianRupee className="h-4 w-4" /> Record Labour Payment
        </button>
      </div>

      {/* Filters Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
        <div className="w-full flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5">
          {/* Payment Method Filter */}
          <div className="relative w-full sm:w-auto inline-flex items-center">
            <Filter className="absolute left-3 h-4 w-4 text-slate-400 pointer-events-none" />
            <select
              value={selectedMethod}
              onChange={(e) => {
                setSelectedMethod(e.target.value);
                setPage(1);
              }}
              className="w-full sm:w-auto h-10 pl-9 pr-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 hover:bg-white hover:border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#7A1F2B] cursor-pointer transition"
            >
              <option value="">All Payment Methods</option>
              <option value="CASH">Cash</option>
              <option value="UPI">UPI</option>
              <option value="BANK_TRANSFER">Bank Transfer</option>
              <option value="CHEQUE">Cheque</option>
            </select>
          </div>

          {/* Cashier Filter */}
          <div className="relative w-full sm:w-auto inline-flex items-center">
            <select
              value={selectedCashierId}
              onChange={(e) => {
                setSelectedCashierId(e.target.value);
                setPage(1);
              }}
              className="w-full sm:w-auto h-10 px-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 hover:bg-white hover:border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#7A1F2B] cursor-pointer transition"
            >
              <option value="">All Cashiers</option>
              {cashiers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.user?.fullName || `Cashier ${c.id.slice(0, 6)}`}
                </option>
              ))}
            </select>
          </div>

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

          <button
            onClick={() => {
              setSelectedMethod("");
              setSelectedCashierId("");
              setDatePreset("ALL");
              setCustomStartDate("");
              setCustomEndDate("");
              setPage(1);
            }}
            className="h-10 px-3 text-slate-400 hover:text-slate-600 rounded-xl hover:bg-slate-100 border border-slate-200 transition inline-flex items-center justify-center gap-1 text-xs font-semibold"
            title="Reset Filters"
          >
            <RotateCcw className="h-4 w-4" />
            <span className="sm:hidden">Reset</span>
          </button>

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

          {/* Cards vs Table View Mode Switcher */}
          <div className="w-full sm:w-auto h-10 p-1 inline-flex items-center bg-slate-100/80 border border-slate-200 rounded-xl flex-shrink-0">
            <button
              type="button"
              onClick={() => setViewMode("CARD")}
              className={`flex-1 sm:flex-none h-full px-4 text-xs font-bold rounded-lg transition ${
                viewMode === "CARD" ? "bg-white text-[#7A1F2B] shadow-sm" : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Cards
            </button>
            <button
              type="button"
              onClick={() => setViewMode("TABLE")}
              className={`flex-1 sm:flex-none h-full px-4 text-xs font-bold rounded-lg transition ${
                viewMode === "TABLE" ? "bg-white text-[#7A1F2B] shadow-sm" : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Table
            </button>
          </div>
        </div>
      </div>

      {error ? (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm flex items-center gap-2">
          <AlertCircle className="h-5 w-5 flex-shrink-0" />
          <span>{error}</span>
        </div>
      ) : null}

      {(() => {
        const filteredPayments = payments.filter((pay) => {
          if (!showReversed && pay.status === "REVERSED") return false;
          return isDateInPresetRange(pay.paymentDate, datePreset, customStartDate, customEndDate);
        });

        return viewMode === "CARD" ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {loading ? (
              [...Array(6)].map((_, i) => (
                <div key={i} className="p-4 bg-white rounded-2xl border border-slate-200 animate-pulse space-y-2">
                  <div className="h-4 bg-slate-200 rounded w-1/3"></div>
                  <div className="h-4 bg-slate-200 rounded w-1/2"></div>
                </div>
              ))
            ) : filteredPayments.length > 0 ? (
              filteredPayments.map((pay) => (
                <div key={pay.id} className="p-5 bg-white rounded-2xl border border-slate-200 border-l-4 border-l-emerald-600 shadow-sm hover:shadow-md transition flex flex-col justify-between space-y-3">
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <Link href={`/dashboard/labour/accounts/${pay.labourId}`} className="font-bold text-slate-900 text-base hover:underline text-[#7A1F2B]">
                          {pay.labour?.name || "Labourer"}
                        </Link>
                        <p className="text-xs text-slate-500 mt-0.5">{formatDate(pay.paymentDate)}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-lg font-bold text-emerald-600">{formatCurrency(pay.amount)}</p>
                        <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-50 text-emerald-700 mt-0.5">
                          {pay.paymentMethod}
                        </span>
                      </div>
                    </div>

                    <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600">
                      <span>Cashier: {pay.cashier?.user?.fullName || (pay.cashierId ? "Cashier Account" : "Not Assigned")}</span>
                      <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold ${pay.status === "ACTIVE" ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"}`}>
                        {pay.status}
                      </span>
                    </div>

                    {pay.remarks ? <p className="text-xs text-slate-500 bg-slate-50 p-2 rounded-lg">{pay.remarks}</p> : null}
                  </div>

                  {pay.status === "ACTIVE" ? (
                    <button
                      onClick={() => {
                        setReversalTarget(pay);
                        setReversalReason("");
                      }}
                      className="w-full py-1.5 text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 rounded-xl transition text-center"
                    >
                      Reverse Payment
                    </button>
                  ) : null}
                </div>
              ))
            ) : (
              <div className="col-span-full p-8 bg-white rounded-2xl border border-slate-200 text-center text-slate-400 text-sm">
                No labour payments recorded. Click "Record Labour Payment" to create one.
              </div>
            )}
          </div>
        ) : (
          /* VIEW MODE 2: TABLE VIEW */
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-semibold uppercase text-slate-500 bg-slate-50">
                    <th className="py-3.5 px-4">Date</th>
                    <th className="py-3.5 px-4">Labourer</th>
                    <th className="py-3.5 px-4">Payment Method</th>
                    <th className="py-3.5 px-4">Cashier</th>
                    <th className="py-3.5 px-4 text-right">Amount (₹)</th>
                    <th className="py-3.5 px-4">Remarks</th>
                    <th className="py-3.5 px-4 text-center">Status</th>
                    <th className="py-3.5 px-4 text-center">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {loading ? (
                    [...Array(5)].map((_, i) => (
                      <tr key={i} className="animate-pulse">
                        <td colSpan={8} className="py-4 px-4"><div className="h-4 bg-slate-200 rounded"></div></td>
                      </tr>
                    ))
                  ) : filteredPayments.length > 0 ? (
                    filteredPayments.map((pay) => (
                      <tr key={pay.id} className="hover:bg-slate-50/80 transition">
                        <td className="py-3.5 px-4 font-medium text-slate-900">{formatDate(pay.paymentDate)}</td>
                        <td className="py-3.5 px-4 font-semibold text-slate-900">
                          <Link href={`/dashboard/labour/accounts/${pay.labourId}`} className="hover:underline text-[#7A1F2B]">
                            {pay.labour?.name || "Labourer"}
                          </Link>
                        </td>
                        <td className="py-3.5 px-4">
                          <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold bg-emerald-50 text-emerald-700">
                            {pay.paymentMethod}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-slate-600">
                          {pay.cashier?.user?.fullName || (pay.cashierId ? "Cashier Account" : "Not Assigned")}
                        </td>
                        <td className="py-3.5 px-4 text-right font-bold text-emerald-600">{formatCurrency(pay.amount)}</td>
                        <td className="py-3.5 px-4 text-slate-500 text-xs">{pay.remarks || "-"}</td>
                        <td className="py-3.5 px-4 text-center">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold ${pay.status === "ACTIVE" ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"
                              }`}
                          >
                            {pay.status}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-center">
                          {pay.status === "ACTIVE" ? (
                            <button
                              onClick={() => {
                                setReversalTarget(pay);
                                setReversalReason("");
                              }}
                              className="inline-flex items-center px-2.5 py-1 text-xs font-medium text-rose-700 bg-rose-50 hover:bg-rose-100 rounded-lg transition"
                            >
                              Reverse
                            </button>
                          ) : (
                            <span className="text-xs text-slate-400">-</span>
                          )}
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={8} className="py-12 text-center text-slate-400">
                        No labour payments recorded. Click "Record Labour Payment" to create one.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        );
      })()}

      {/* Record Payment Modal */}
      {showPayModal ? (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-xl max-w-md w-full border border-slate-200 animate-in fade-in zoom-in duration-150 my-auto max-h-[calc(100vh-2rem)] flex flex-col overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-slate-100 flex items-center justify-between bg-slate-50 flex-shrink-0">
              <h2 className="text-base sm:text-lg font-bold text-slate-900">Record Labour Payment</h2>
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
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Plant *</label>
                  <select
                    value={payForm.plantId}
                    onChange={(e) => setPayForm({ ...payForm, plantId: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-[#7A1F2B]"
                    required
                  >
                    {plants.map((p) => (
                      <option key={p.id} value={p.id}>{p.name}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Labourer *</label>
                  <select
                    value={payForm.labourId}
                    onChange={(e) => setPayForm({ ...payForm, labourId: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-[#7A1F2B]"
                    required
                  >
                    {labours.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.name} ({l.mobile || "No Mobile"}) - Outstanding: {formatCurrency(l.accountSummary?.currentOutstanding)}
                      </option>
                    ))}
                  </select>
                </div>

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
                    placeholder="e.g. 2000"
                    value={payForm.amount}
                    onChange={(e) => setPayForm({ ...payForm, amount: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 font-bold text-slate-900 rounded-xl text-sm focus:ring-2 focus:ring-[#7A1F2B]"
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
                    placeholder="Optional remarks..."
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

      {/* Reversal Confirmation Modal */}
      {reversalTarget ? (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-xl max-w-sm w-full p-5 sm:p-6 border border-slate-200 animate-in fade-in zoom-in duration-150 my-auto max-h-[calc(100vh-2rem)] overflow-y-auto">
            <h2 className="text-base font-bold text-slate-900 mb-2">Reverse Labour Payment</h2>
            <p className="text-xs text-slate-500 mb-4">
              Reversing will reinstate the labour outstanding balance and create counter-entries in both Labour and Cashier ledgers.
            </p>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Reason for Reversal *</label>
                <input
                  type="text"
                  placeholder="e.g. Duplicate payment entry"
                  value={reversalReason}
                  onChange={(e) => setReversalReason(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-[#7A1F2B]"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setReversalTarget(null)}
                  className="px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100 rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={submitting || !reversalReason.trim()}
                  onClick={handleReversalSubmit}
                  className="px-5 py-2 text-sm font-semibold text-white bg-rose-700 hover:bg-rose-800 rounded-xl shadow-sm disabled:opacity-50"
                >
                  {submitting ? "Reversing..." : "Confirm Reversal"}
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
