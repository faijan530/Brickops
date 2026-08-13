"use client";

import { useEffect, useState } from "react";
import {
  FileText,
  BadgeIndianRupee,
  Users,
  Filter,
  RotateCcw,
  Download,
  AlertCircle
} from "lucide-react";
import { labourApi } from "@/modules/labour/api";
import { formatLabourBalance } from "@/modules/labour/utils";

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
  const totalWorkAmount = outstandingData.reduce((acc, item) => acc + parseFloat(String(item.totalWorkAmount || 0)), 0);
  const totalPaidAmount = outstandingData.reduce((acc, item) => acc + parseFloat(String(item.totalPaidAmount || 0)), 0);

  const grandCategoryCost = categoryCostData.reduce((acc, item) => acc + parseFloat(String(item.totalAmount || 0)), 0);

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Labour Reports</h1>
          <p className="text-sm text-slate-500 mt-1">Financial and operational reports for plant labour management.</p>
        </div>

        {/* Tabs */}
        <div className="inline-flex p-1 bg-slate-100 rounded-xl border border-slate-200">
          <button
            onClick={() => setActiveTab("OUTSTANDING")}
            className={`px-4 py-2 text-xs font-semibold rounded-lg transition ${
              activeTab === "OUTSTANDING" ? "bg-white text-[#7A1F2B] shadow-sm" : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Labour Outstanding Report
          </button>
          <button
            onClick={() => setActiveTab("CATEGORY_COST")}
            className={`px-4 py-2 text-xs font-semibold rounded-lg transition ${
              activeTab === "CATEGORY_COST" ? "bg-white text-[#7A1F2B] shadow-sm" : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Category-wise Labour Cost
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
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
              <p className="text-xs font-semibold uppercase text-slate-500">Total Labour Accrued Work</p>
              <p className="text-2xl font-bold text-slate-900 mt-1">{formatCurrency(totalWorkAmount)}</p>
            </div>
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
              <p className="text-xs font-semibold uppercase text-slate-500">Total Settled Payments</p>
              <p className="text-2xl font-bold text-emerald-600 mt-1">{formatCurrency(totalPaidAmount)}</p>
            </div>
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
              <p className="text-xs font-semibold uppercase text-slate-500">Net Labour Outstanding</p>
              <p className="text-2xl font-bold text-rose-700 mt-1">{formatCurrency(totalOutstanding)}</p>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden p-6">
            <h2 className="text-base font-semibold text-slate-900 mb-4">Labour Outstanding Summary</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-semibold uppercase text-slate-500 bg-slate-50">
                    <th className="py-3 px-4">Labourer</th>
                    <th className="py-3 px-4">Plant</th>
                    <th className="py-3 px-4 text-right">Total Work (₹)</th>
                    <th className="py-3 px-4 text-right">Total Paid (₹)</th>
                    <th className="py-3 px-4 text-right">Outstanding (₹)</th>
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
                    outstandingData.map((row) => (
                      <tr key={row.id} className="hover:bg-slate-50/80 transition">
                        <td className="py-3.5 px-4 font-semibold text-slate-900">{row.labour?.name || "Labourer"}</td>
                        <td className="py-3.5 px-4 text-slate-600">{row.plant?.name || "-"}</td>
                        <td className="py-3.5 px-4 text-right font-medium text-slate-800">{formatCurrency(row.totalWorkAmount)}</td>
                        <td className="py-3.5 px-4 text-right font-medium text-emerald-600">{formatCurrency(row.totalPaidAmount)}</td>
                        <td className="py-3.5 px-4 text-right font-bold">
                          {(() => {
                            const bal = formatLabourBalance(row.currentOutstanding);
                            return <span className={bal.colorClass}>{bal.text}</span>;
                          })()}
                        </td>
                      </tr>
                    ))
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
          </div>
        </div>
      ) : null}

      {/* CATEGORY COST TAB */}
      {activeTab === "CATEGORY_COST" ? (
        <div className="space-y-6">
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm max-w-sm">
            <p className="text-xs font-semibold uppercase text-slate-500">Total Accrued Labour Cost</p>
            <p className="text-2xl font-bold text-slate-900 mt-1">{formatCurrency(grandCategoryCost)}</p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden p-6">
            <h2 className="text-base font-semibold text-slate-900 mb-4">Category-wise Labour Cost Breakdown</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-semibold uppercase text-slate-500 bg-slate-50">
                    <th className="py-3 px-4">Expense Category</th>
                    <th className="py-3 px-4 text-center">Work Entries Count</th>
                    <th className="py-3 px-4 text-right">Total Cost (₹)</th>
                    <th className="py-3 px-4 text-right">Share (%)</th>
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
          </div>
        </div>
      ) : null}
    </div>
  );
}
