"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Users,
  Receipt,
  BadgeIndianRupee,
  Plus,
  ArrowRight,
  TrendingUp,
  Clock,
  CheckCircle,
  AlertCircle,
  Calendar
} from "lucide-react";
import { labourApi, LabourOverviewDto } from "@/modules/labour/api";
import { formatLabourBalance, DatePreset, isDateInPresetRange } from "@/modules/labour/utils";

function formatCurrency(amount: string | number) {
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

export default function LabourOverviewPage() {
  const [overview, setOverview] = useState<LabourOverviewDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [datePreset, setDatePreset] = useState<DatePreset>("ALL");
  const [customStartDate, setCustomStartDate] = useState("");
  const [customEndDate, setCustomEndDate] = useState("");

  useEffect(() => {
    fetchOverview();
  }, []);

  const fetchOverview = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await labourApi.getOverview();
      if (res.success && res.data) {
        setOverview(res.data);
      } else {
        setError("Failed to load overview data.");
      }
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || "An error occurred");
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="p-6 space-y-6 animate-pulse">
        <div className="h-8 w-48 bg-slate-200 rounded"></div>
        <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="h-28 bg-slate-200 rounded-xl"></div>
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="h-64 bg-slate-200 rounded-xl"></div>
          <div className="h-64 bg-slate-200 rounded-xl"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Labour Overview</h1>
          <p className="text-sm text-slate-500 mt-1">Summary of labour activities, payments and outstanding balances.</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {/* Date Range Selector */}
          <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs">
            <Calendar className="h-4 w-4 text-slate-400 flex-shrink-0" />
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
                className="px-2.5 py-1.5 bg-white border border-slate-200 rounded-xl text-slate-700 focus:ring-2 focus:ring-[#7A1F2B] outline-none"
              />
              <span className="text-slate-400 font-medium">to</span>
              <input
                type="date"
                value={customEndDate}
                onChange={(e) => setCustomEndDate(e.target.value)}
                className="px-2.5 py-1.5 bg-white border border-slate-200 rounded-xl text-slate-700 focus:ring-2 focus:ring-[#7A1F2B] outline-none"
              />
            </div>
          ) : null}

          <Link
            href="/dashboard/labour/work-entries"
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#7A1F2B] hover:bg-[#621822] rounded-xl shadow-sm transition"
          >
            <Plus className="h-4 w-4" /> Add Work Entry
          </Link>
          <Link
            href="/dashboard/labour/payments"
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-xl shadow-sm transition"
          >
            <BadgeIndianRupee className="h-4 w-4 text-emerald-600" /> Record Payment
          </Link>
        </div>
      </div>

      {error ? (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm flex items-center gap-2">
          <AlertCircle className="h-5 w-5 flex-shrink-0" />
          <span>{error}</span>
        </div>
      ) : null}

      {/* Overview Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200 border-l-4 border-l-purple-600 shadow-sm hover:shadow-md transition flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">Active Labour</span>
            <div className="h-9 w-9 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center">
              <Users className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-3">
            <p className="text-2xl font-bold text-slate-900">{overview?.activeLabourCount ?? 0}</p>
            <p className="text-xs text-slate-500 mt-0.5">Active Labourers</p>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 border-l-4 border-l-blue-600 shadow-sm hover:shadow-md transition flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">Today Worked</span>
            <div className="h-9 w-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
              <Clock className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-3">
            <p className="text-2xl font-bold text-slate-900">{overview?.todayWorkedCount ?? 0}</p>
            <p className="text-xs text-slate-500 mt-0.5">Worked Today</p>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 border-l-4 border-l-emerald-600 shadow-sm hover:shadow-md transition flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">Today's Work Amount</span>
            <div className="h-9 w-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <Receipt className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-3">
            <p className="text-2xl font-bold text-slate-900">{formatCurrency(overview?.todayWorkAmount ?? 0)}</p>
            <p className="text-xs text-emerald-600 mt-0.5 font-medium flex items-center gap-1">
              <TrendingUp className="h-3 w-3" /> Accrued Today
            </p>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 border-l-4 border-l-amber-500 shadow-sm hover:shadow-md transition flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">Today's Payments</span>
            <div className="h-9 w-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <BadgeIndianRupee className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-3">
            <p className="text-2xl font-bold text-slate-900">{formatCurrency(overview?.todayPaymentsAmount ?? 0)}</p>
            <p className="text-xs text-slate-500 mt-0.5">Paid Out Today</p>
          </div>
        </div>

        {(() => {
          const bal = formatLabourBalance(overview?.totalOutstanding ?? 0);
          return (
            <div className="bg-white p-5 rounded-2xl border border-slate-200 border-l-4 border-l-rose-600 shadow-sm hover:shadow-md transition flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">{bal.type === "ADVANCE" ? "Total Advance" : "Total Outstanding"}</span>
                <div className="h-9 w-9 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
                  <AlertCircle className="h-5 w-5" />
                </div>
              </div>
              <div className="mt-3">
                <p className={`text-2xl font-bold ${bal.colorClass}`}>{bal.text}</p>
                <p className="text-xs text-slate-500 mt-0.5">Across All Labourers</p>
              </div>
            </div>
          );
        })()}
      </div>

      {/* Main Grid: Recent Work Entries & Recent Payments */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Work Entries */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden flex flex-col justify-between">
          <div className="p-5 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Recent Work Entries</h2>
              <p className="text-xs text-slate-500">Latest work recorded by labourers</p>
            </div>
            <Link
              href="/dashboard/labour/work-entries"
              className="text-xs font-semibold text-[#7A1F2B] hover:text-[#5c1720] flex items-center gap-1"
            >
              View All <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="divide-y divide-slate-100 overflow-x-auto">
            {(() => {
              const list = (overview?.recentWorkEntries || []).filter((entry) =>
                isDateInPresetRange(entry.workDate, datePreset, customStartDate, customEndDate)
              );
              return list.length > 0 ? (
                list.map((entry) => (
                  <div key={entry.id} className="p-4 hover:bg-slate-50 transition flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 truncate">{entry.labour?.name || "Labourer"}</p>
                      <p className="text-xs text-slate-500 flex items-center gap-2 mt-0.5">
                        <span>{entry.labourCategory?.name || entry.category?.name || "Work"}</span>
                        <span>•</span>
                        <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-slate-100 text-slate-700">
                          {entry.workType.replace("_", " ")}
                        </span>
                      </p>
                    </div>
                    <div className="text-right flex-shrink-0">
                      <p className="text-sm font-bold text-slate-900">{formatCurrency(entry.finalAmount)}</p>
                      <p className="text-xs text-slate-400">{formatDate(entry.workDate)}</p>
                    </div>
                  </div>
                ))
              ) : (
                <div className="p-8 text-center text-slate-400 text-sm">No recent work entries found</div>
              );
            })()}
          </div>

          <div className="p-3 bg-slate-50 border-t border-slate-100 text-center">
            <Link href="/dashboard/labour/work-entries" className="text-xs font-semibold text-slate-600 hover:text-slate-900">
              View all work entries →
            </Link>
          </div>
        </div>

        {/* Recent Payments */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden flex flex-col justify-between">
          <div className="p-5 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Recent Payments</h2>
              <p className="text-xs text-slate-500">Latest payments made to labourers</p>
            </div>
            <Link
              href="/dashboard/labour/payments"
              className="text-xs font-semibold text-[#7A1F2B] hover:text-[#5c1720] flex items-center gap-1"
            >
              View All <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="divide-y divide-slate-100 overflow-x-auto">
            {(() => {
              const list = (overview?.recentPayments || []).filter((pay) =>
                isDateInPresetRange(pay.paymentDate, datePreset, customStartDate, customEndDate)
              );
              return list.length > 0 ? (
                list.map((pay) => (
                  <div key={pay.id} className="p-4 hover:bg-slate-50 transition flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 truncate">{pay.labour?.name || "Labourer"}</p>
                      <p className="text-xs text-slate-500 flex items-center gap-2 mt-0.5">
                        <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-emerald-50 text-emerald-700">
                          {pay.paymentMethod}
                        </span>
                        {pay.cashier?.user ? (
                          <>
                            <span>•</span>
                            <span>Cashier: {pay.cashier.user.fullName}</span>
                          </>
                        ) : null}
                      </p>
                    </div>
                    <div className="text-right flex-shrink-0">
                      <p className="text-sm font-bold text-emerald-600">{formatCurrency(pay.amount)}</p>
                      <p className="text-xs text-slate-400">{formatDate(pay.paymentDate)}</p>
                    </div>
                  </div>
                ))
              ) : (
                <div className="p-8 text-center text-slate-400 text-sm">No recent payments found</div>
              );
            })()}
          </div>

          <div className="p-3 bg-slate-50 border-t border-slate-100 text-center">
            <Link href="/dashboard/labour/payments" className="text-xs font-semibold text-slate-600 hover:text-slate-900">
              View all payments →
            </Link>
          </div>
        </div>
      </div>

      {/* Highest Outstanding Accounts */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Highest Outstanding Labour Accounts</h2>
            <p className="text-xs text-slate-500">Labourers with the highest pending balances</p>
          </div>
          <Link href="/dashboard/labour/accounts" className="text-xs font-semibold text-[#7A1F2B] hover:text-[#5c1720] flex items-center gap-1">
            View All Accounts <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-semibold uppercase text-slate-500 bg-slate-50/50">
                <th className="py-3 px-4">Labourer</th>
                <th className="py-3 px-4 text-right">Total Work</th>
                <th className="py-3 px-4 text-right">Total Paid</th>
                <th className="py-3 px-4 text-right">Outstanding</th>
                <th className="py-3 px-4 text-center">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {overview?.highestOutstandingAccounts && overview.highestOutstandingAccounts.length > 0 ? (
                overview.highestOutstandingAccounts.map((summary: any) => (
                  <tr key={summary.id} className="hover:bg-slate-50/80 transition">
                    <td className="py-3 px-4 font-medium text-slate-900">
                      <Link href={`/dashboard/labour/accounts/${summary.labourId}`} className="hover:underline text-[#7A1F2B]">
                        {summary.labour?.name || "Labourer"}
                      </Link>
                      {summary.labour?.mobile ? (
                        <p className="text-xs text-slate-400">{summary.labour.mobile}</p>
                      ) : null}
                    </td>
                    <td className="py-3 px-4 text-right font-medium text-slate-700">{formatCurrency(summary.totalWorkAmount)}</td>
                    <td className="py-3 px-4 text-right font-medium text-emerald-600">{formatCurrency(summary.totalPaidAmount)}</td>
                    <td className="py-3 px-4 text-right font-bold">
                      {(() => {
                        const bal = formatLabourBalance(summary.currentOutstanding);
                        return <span className={bal.colorClass}>{bal.text}</span>;
                      })()}
                    </td>
                    <td className="py-3 px-4 text-center">
                      <Link
                        href={`/dashboard/labour/accounts/${summary.labourId}`}
                        className="inline-flex items-center px-3 py-1 text-xs font-medium text-[#7A1F2B] bg-rose-50 hover:bg-rose-100 rounded-lg transition"
                      >
                        View Account
                      </Link>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-slate-400 text-sm">No accounts found</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
