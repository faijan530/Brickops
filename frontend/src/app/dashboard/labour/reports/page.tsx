"use client";

import { useEffect, useState } from "react";
import {
  FileText,
  BadgeIndianRupee,
  Users,
  Filter,
  RotateCcw,
  Download,
  AlertCircle,
  Calendar
} from "lucide-react";
import { labourApi } from "@/modules/labour/api";
import { formatLabourBalance, DatePreset, isDateInPresetRange } from "@/modules/labour/utils";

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

export default function LabourReportsPage() {
  const [activeTab, setActiveTab] = useState<"OUTSTANDING" | "CATEGORY_COST">("OUTSTANDING");

  const [outstandingData, setOutstandingData] = useState<any[]>([]);
  const [categoryCostData, setCategoryCostData] = useState<any[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [viewMode, setViewMode] = useState<"CARD" | "TABLE">("TABLE");
  const [datePreset, setDatePreset] = useState<DatePreset>("ALL");
  const [customStartDate, setCustomStartDate] = useState("");
  const [customEndDate, setCustomEndDate] = useState("");

  useEffect(() => {
    if (typeof window !== "undefined" && window.innerWidth < 768) {
      setViewMode("CARD");
    }
  }, []);

  useEffect(() => {
    fetchReportData();
  }, [activeTab]);

  const fetchReportData = async () => {
    setLoading(true);
    setError(null);
    try {
      if (activeTab === "OUTSTANDING") {
        const res = await labourApi.getOutstandingReport();
        if (res.success && res.data) {
          setOutstandingData(res.data);
        }
      } else {
        const res = await labourApi.getCategoryCostReport();
        if (res.success && res.data) {
          setCategoryCostData(res.data);
        }
      }
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || "Failed to load report data");
    } finally {
      setLoading(false);
    }
  };

  const totalOutstanding = outstandingData.reduce((acc, item) => acc + parseFloat(String(item.currentOutstanding || 0)), 0);
  const totalWorkAmount = outstandingData.reduce((acc, item) => {
    const opBal = parseFloat(String(item.openingBalance || 0)) || 0;
    const workAmt = parseFloat(String(item.totalWorkAmount || 0)) || 0;
    return acc + opBal + workAmt;
  }, 0);
  const totalPaidAmount = outstandingData.reduce((acc, item) => acc + parseFloat(String(item.totalPaidAmount || 0)), 0);

  const grandCategoryCost = categoryCostData.reduce((acc, item) => acc + parseFloat(String(item.totalAmount || 0)), 0);

  return (
    <div className="p-4 sm:p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900">Labour Reports</h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">Financial and operational reports for plant labour management.</p>
        </div>

        {/* Tabs */}
        <div className="grid grid-cols-2 w-full sm:w-auto p-1 bg-slate-100 rounded-xl border border-slate-200">
          <button
            onClick={() => setActiveTab("OUTSTANDING")}
            className={`px-3 sm:px-4 py-2 text-xs font-bold rounded-lg transition text-center ${activeTab === "OUTSTANDING" ? "bg-white text-[#7A1F2B] shadow-sm" : "text-slate-600 hover:text-slate-900"
              }`}
          >
            Labour Outstanding
          </button>
          <button
            onClick={() => setActiveTab("CATEGORY_COST")}
            className={`px-3 sm:px-4 py-2 text-xs font-bold rounded-lg transition text-center ${activeTab === "CATEGORY_COST" ? "bg-white text-[#7A1F2B] shadow-sm" : "text-slate-600 hover:text-slate-900"
              }`}
          >
            Category Cost
          </button>
        </div>
      </div>

      {error ? (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm flex items-center gap-2">
          <AlertCircle className="h-5 w-5 flex-shrink-0" />
          <span>{error}</span>
        </div>
      ) : null}

      {/* OUTSTANDING REPORT TAB */}
      {activeTab === "OUTSTANDING" ? (
        <div className="space-y-6">
          {/* Summary Row */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white p-5 rounded-2xl border border-slate-200 border-l-4 border-l-blue-600 shadow-sm hover:shadow-md transition">
              <p className="text-xs font-semibold uppercase text-slate-500">Total Accrued Work</p>
              <p className="text-2xl font-bold text-slate-900 mt-1">{formatCurrency(totalWorkAmount)}</p>
            </div>
            <div className="bg-white p-5 rounded-2xl border border-slate-200 border-l-4 border-l-emerald-600 shadow-sm hover:shadow-md transition">
              <p className="text-xs font-semibold uppercase text-slate-500">Total Settled Payments</p>
              <p className="text-2xl font-bold text-emerald-600 mt-1">{formatCurrency(totalPaidAmount)}</p>
            </div>
            <div className="bg-white p-5 rounded-2xl border border-slate-200 border-l-4 border-l-rose-600 shadow-sm hover:shadow-md transition">
              <p className="text-xs font-semibold uppercase text-slate-500">Net Labour Outstanding</p>
              <p className="text-2xl font-bold text-rose-700 mt-1">{formatCurrency(totalOutstanding)}</p>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden p-5 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <h2 className="text-base sm:text-lg font-bold text-slate-900">Labour Outstanding Summary</h2>
                <p className="text-xs text-slate-500 mt-0.5">Overview of opening balances, work entries, payments and net outstanding</p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
                {/* Date Range Selector */}
                <div className="flex items-center gap-1.5">
                  <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs">
                    <Calendar className="h-3.5 w-3.5 text-slate-400 flex-shrink-0" />
                    <select
                      value={datePreset}
                      onChange={(e) => setDatePreset(e.target.value as DatePreset)}
                      className="bg-transparent font-semibold text-slate-700 focus:outline-none cursor-pointer"
                    >
                      <option value="ALL">All Time</option>
                      <option value="TODAY">Today</option>
                      <option value="THIS_WEEK">This Week</option>
                      <option value="THIS_MONTH">This Month</option>
                      <option value="CUSTOM">Custom Range</option>
                    </select>
                  </div>

                  {datePreset === "CUSTOM" ? (
                    <div className="flex items-center gap-1.5 text-xs">
                      <input
                        type="date"
                        value={customStartDate}
                        onChange={(e) => setCustomStartDate(e.target.value)}
                        className="px-2 py-1 bg-white border border-slate-200 rounded-xl text-slate-700 focus:ring-2 focus:ring-[#7A1F2B] outline-none"
                      />
                      <span className="text-slate-400 font-medium">to</span>
                      <input
                        type="date"
                        value={customEndDate}
                        onChange={(e) => setCustomEndDate(e.target.value)}
                        className="px-2 py-1 bg-white border border-slate-200 rounded-xl text-slate-700 focus:ring-2 focus:ring-[#7A1F2B] outline-none"
                      />
                    </div>
                  ) : null}
                </div>

                {/* View Switcher Toggle */}
                <div className="inline-flex p-1 bg-slate-100 rounded-xl border border-slate-200">
                  <button
                    type="button"
                    onClick={() => setViewMode("CARD")}
                    className={`px-3 py-1 text-xs font-bold rounded-lg transition ${viewMode === "CARD" ? "bg-white text-[#7A1F2B] shadow-sm" : "text-slate-600 hover:text-slate-900"
                      }`}
                  >
                    Cards
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode("TABLE")}
                    className={`px-3 py-1 text-xs font-bold rounded-lg transition ${viewMode === "TABLE" ? "bg-white text-[#7A1F2B] shadow-sm" : "text-slate-600 hover:text-slate-900"
                      }`}
                  >
                    Table
                  </button>
                </div>
              </div>
            </div>

            {viewMode === "CARD" ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {loading ? (
                  [...Array(6)].map((_, i) => (
                    <div key={i} className="p-4 bg-white rounded-2xl border border-slate-200 animate-pulse space-y-2">
                      <div className="h-4 bg-slate-200 rounded w-1/2"></div>
                      <div className="h-4 bg-slate-200 rounded w-1/3"></div>
                    </div>
                  ))
                ) : outstandingData.length > 0 ? (
                  outstandingData.map((row) => {
                    const opBal = parseFloat(String(row.openingBalance || 0)) || 0;
                    const workAmt = parseFloat(String(row.totalWorkAmount || 0)) || 0;
                    const totWork = opBal + workAmt;
                    const bal = formatLabourBalance(row.currentOutstanding);

                    return (
                      <div key={row.id} className="p-5 bg-white rounded-2xl border border-slate-200 border-l-4 border-l-[#7A1F2B] shadow-sm hover:shadow-md transition space-y-3">
                        <div className="flex items-center justify-between">
                          <h3 className="font-bold text-slate-900 text-base">{row.labour?.name || "Labourer"}</h3>
                          <span className="text-xs text-slate-500">{row.labour?.mobile ? `📱 ${row.labour.mobile}` : ""}</span>
                        </div>

                        <div className="grid grid-cols-2 gap-2 bg-slate-50 p-3 rounded-xl text-xs">
                          <div>
                            <span className="text-slate-500 block">Opening Bal</span>
                            <span className="font-semibold text-slate-900">{formatCurrency(row.openingBalance)}</span>
                          </div>
                          <div>
                            <span className="text-slate-500 block">Total Work</span>
                            <span className="font-semibold text-slate-900">{formatCurrency(totWork)}</span>
                          </div>
                          <div>
                            <span className="text-slate-500 block">Total Paid</span>
                            <span className="font-semibold text-emerald-600">{formatCurrency(row.totalPaidAmount)}</span>
                          </div>
                          <div>
                            <span className="text-slate-500 block">Outstanding</span>
                            <span className={`font-bold ${bal.colorClass}`}>{bal.text}</span>
                          </div>
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <div className="col-span-full py-8 text-center text-slate-400 text-sm">
                    No outstanding records found.
                  </div>
                )}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs font-semibold uppercase text-slate-500 bg-slate-50">
                      <th className="py-3.5 px-4">Labourer</th>
                      <th className="py-3.5 px-4 text-center">Opening Balance (₹)</th>
                      <th className="py-3.5 px-4 text-right">Work Amount (₹)</th>
                      <th className="py-3.5 px-4 text-right">Paid Amount (₹)</th>
                      <th className="py-3.5 px-4 text-right">Outstanding (₹)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {loading ? (
                      [...Array(5)].map((_, i) => (
                        <tr key={i} className="animate-pulse">
                          <td colSpan={5} className="py-4 px-4"><div className="h-4 bg-slate-200 rounded"></div></td>
                        </tr>
                      ))
                    ) : outstandingData.length > 0 ? (
                      outstandingData.map((row) => {
                        const opBal = parseFloat(String(row.openingBalance || 0)) || 0;
                        const workAmt = parseFloat(String(row.totalWorkAmount || 0)) || 0;
                        const totWork = opBal + workAmt;
                        const bal = formatLabourBalance(row.currentOutstanding);

                        return (
                          <tr key={row.id} className="hover:bg-slate-50/80 transition">
                            <td className="py-3.5 px-4 font-semibold text-slate-900">{row.labour?.name || "Labourer"}</td>
                            <td className="py-3.5 px-4 text-center font-medium text-slate-900">{formatCurrency(row.openingBalance)}</td>
                            <td className="py-3.5 px-4 text-right font-semibold text-slate-900">{formatCurrency(totWork)}</td>
                            <td className="py-3.5 px-4 text-right font-medium text-emerald-600">{formatCurrency(row.totalPaidAmount)}</td>
                            <td className="py-3.5 px-4 text-right font-bold">
                              <span className={bal.colorClass}>{bal.text}</span>
                            </td>
                          </tr>
                        );
                      })
                    ) : (
                      <tr>
                        <td colSpan={5} className="py-8 text-center text-slate-400">
                          No outstanding records found.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      ) : null}

      {/* CATEGORY COST TAB */}
      {activeTab === "CATEGORY_COST" ? (
        <div className="space-y-6">
          <div className="bg-white p-5 rounded-2xl border border-slate-200 border-l-4 border-l-purple-600 shadow-sm hover:shadow-md transition max-w-sm">
            <p className="text-xs font-semibold uppercase text-slate-500">Total Accrued Labour Cost</p>
            <p className="text-2xl font-bold text-slate-900 mt-1">{formatCurrency(grandCategoryCost)}</p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden p-5 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <h2 className="text-base sm:text-lg font-bold text-slate-900">Category-wise Labour Cost Breakdown</h2>
                <p className="text-xs text-slate-500 mt-0.5">Distribution of work entries and costs across expense categories</p>
              </div>

              {/* View Switcher Toggle */}
              <div className="inline-flex p-1 bg-slate-100 rounded-xl border border-slate-200 self-start sm:self-auto">
                <button
                  type="button"
                  onClick={() => setViewMode("CARD")}
                  className={`px-3 py-1 text-xs font-bold rounded-lg transition ${viewMode === "CARD" ? "bg-white text-[#7A1F2B] shadow-sm" : "text-slate-600 hover:text-slate-900"
                    }`}
                >
                  Cards
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("TABLE")}
                  className={`px-3 py-1 text-xs font-bold rounded-lg transition ${viewMode === "TABLE" ? "bg-white text-[#7A1F2B] shadow-sm" : "text-slate-600 hover:text-slate-900"
                    }`}
                >
                  Table
                </button>
              </div>
            </div>

            {viewMode === "CARD" ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {loading ? (
                  [...Array(6)].map((_, i) => (
                    <div key={i} className="p-4 bg-white rounded-2xl border border-slate-200 animate-pulse space-y-2">
                      <div className="h-4 bg-slate-200 rounded w-1/2"></div>
                      <div className="h-4 bg-slate-200 rounded w-1/3"></div>
                    </div>
                  ))
                ) : categoryCostData.length > 0 ? (
                  categoryCostData.map((row) => {
                    const pct = grandCategoryCost > 0 ? ((row.totalAmount / grandCategoryCost) * 100).toFixed(1) : "0";
                    return (
                      <div key={row.categoryId} className="p-5 bg-white rounded-2xl border border-slate-200 border-l-4 border-l-purple-600 shadow-sm hover:shadow-md transition space-y-3">
                        <div className="flex items-center justify-between">
                          <h3 className="font-bold text-slate-900 text-base">{row.categoryName}</h3>
                          <span className="text-xs font-bold text-purple-700 bg-purple-50 px-2 py-0.5 rounded-full">{pct}%</span>
                        </div>

                        <div className="grid grid-cols-2 gap-2 bg-slate-50 p-3 rounded-xl text-xs">
                          <div>
                            <span className="text-slate-500 block">Work Entries</span>
                            <span className="font-semibold text-slate-900">{row.workCount}</span>
                          </div>
                          <div>
                            <span className="text-slate-500 block">Total Cost</span>
                            <span className="font-bold text-slate-900">{formatCurrency(row.totalAmount)}</span>
                          </div>
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <div className="col-span-full py-8 text-center text-slate-400 text-sm">
                    No category cost data recorded.
                  </div>
                )}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs font-semibold uppercase text-slate-500 bg-slate-50">
                      <th className="py-3.5 px-4">Expense Category</th>
                      <th className="py-3.5 px-4 text-center">Work Entries Count</th>
                      <th className="py-3.5 px-4 text-right">Total Cost (₹)</th>
                      <th className="py-3.5 px-4 text-right">Share (%)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {loading ? (
                      [...Array(5)].map((_, i) => (
                        <tr key={i} className="animate-pulse">
                          <td colSpan={4} className="py-4 px-4"><div className="h-4 bg-slate-200 rounded"></div></td>
                        </tr>
                      ))
                    ) : categoryCostData.length > 0 ? (
                      categoryCostData.map((row) => {
                        const pct = grandCategoryCost > 0 ? ((row.totalAmount / grandCategoryCost) * 100).toFixed(1) : "0";
                        return (
                          <tr key={row.categoryId} className="hover:bg-slate-50/80 transition">
                            <td className="py-3.5 px-4 font-semibold text-slate-900">{row.categoryName}</td>
                            <td className="py-3.5 px-4 text-center font-medium text-slate-700">{row.workCount}</td>
                            <td className="py-3.5 px-4 text-right font-bold text-slate-900">{formatCurrency(row.totalAmount)}</td>
                            <td className="py-3.5 px-4 text-right font-semibold text-purple-700">{pct}%</td>
                          </tr>
                        );
                      })
                    ) : (
                      <tr>
                        <td colSpan={4} className="py-8 text-center text-slate-400">
                          No category cost data recorded.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
