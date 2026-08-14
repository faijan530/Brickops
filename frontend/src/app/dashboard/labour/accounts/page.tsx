"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Users,
  Search,
  Plus,
  Filter,
  RotateCcw,
  Eye,
  Edit2,
  X,
  AlertCircle,
  CheckCircle,
  Building2,
  BadgeIndianRupee,
  ChevronDown,
  LayoutGrid,
  Table as TableIcon
} from "lucide-react";
import { labourApi, labourCategoryApi, extractCategoryList, LabourDto } from "@/modules/labour/api";
import { formatLabourBalance } from "@/modules/labour/utils";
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

export default function LabourAccountsPage() {
  const [labours, setLabours] = useState<LabourDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [totalItems, setTotalItems] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize] = useState(20);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [error, setError] = useState<string | null>(null);

  // Add Labour Modal state
  const [showAddModal, setShowAddModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Add Labour Category Modal state
  const [showAddCategoryModal, setShowAddCategoryModal] = useState(false);
  const [newCatName, setNewCatName] = useState("");
  const [creatingCat, setCreatingCat] = useState(false);
  const [catModalError, setCatModalError] = useState<string | null>(null);

  // Form state
  const [plants, setPlants] = useState<Array<{ id: string; name: string }>>([]);
  const [categories, setCategories] = useState<Array<{ id: string; name: string }>>([]);

  const [formData, setFormData] = useState({
    plantId: "",
    name: "",
    mobile: "",
    defaultCategoryId: "",
    defaultDailyRate: "",
    openingBalance: "0",
    joiningDate: new Date().toISOString().split("T")[0],
    address: "",
    remarks: ""
  });

  useEffect(() => {
    fetchAuxiliaryData();
  }, []);

  useEffect(() => {
    fetchLabours();
  }, [page, search, statusFilter]);

  const fetchAuxiliaryData = async () => {
    try {
      try {
        const plantsRes = await apiClient.get("/plants");
        if (plantsRes.data?.data) {
          const plantList = Array.isArray(plantsRes.data.data) ? plantsRes.data.data : plantsRes.data.data.items || [];
          setPlants(plantList);
          if (plantList.length > 0) {
            setFormData((prev) => ({ ...prev, plantId: prev.plantId || plantList[0].id }));
          }
        }
      } catch (_e) { }

      try {
        const catRes = await labourCategoryApi.listCategories({ status: "ACTIVE", pageSize: 200 });
        const catList = extractCategoryList(catRes);
        setCategories(catList);
      } catch (_e) { }
    } catch (_e) { }
  };

  const fetchLabours = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await labourApi.listLabours({
        page,
        pageSize,
        status: statusFilter,
        search
      });
      if (res.success && res.data) {
        setLabours(res.data.items || []);
        setTotalItems(res.data.total || 0);
      }
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || "Failed to load labour accounts.");
    } finally {
      setLoading(false);
    }
  };

  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim()) {
      setFormError("Labourer name is required.");
      return;
    }
    if (!formData.plantId) {
      setFormError("Please select a plant.");
      return;
    }

    setSubmitting(true);
    setFormError(null);

    try {
      const res = await labourApi.createLabour({
        plantId: formData.plantId,
        name: formData.name.trim(),
        mobile: formData.mobile.trim() || undefined,
        defaultCategoryId: formData.defaultCategoryId || undefined,
        defaultDailyRate: formData.defaultDailyRate ? parseFloat(formData.defaultDailyRate) : undefined,
        openingBalance: formData.openingBalance ? parseFloat(formData.openingBalance) : 0,
        joiningDate: formData.joiningDate || undefined,
        address: formData.address.trim() || undefined,
        remarks: formData.remarks.trim() || undefined
      });

      if (res.success) {
        setShowAddModal(false);
        setFormData({
          plantId: plants[0]?.id || "",
          name: "",
          mobile: "",
          defaultCategoryId: "",
          defaultDailyRate: "",
          openingBalance: "0",
          joiningDate: new Date().toISOString().split("T")[0],
          address: "",
          remarks: ""
        });
        fetchLabours();
      }
    } catch (err: any) {
      setFormError(err?.response?.data?.message || err?.message || "Failed to create labourer.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddCategorySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatName.trim()) {
      setCatModalError("Category name is required.");
      return;
    }

    setCreatingCat(true);
    setCatModalError(null);

    try {
      const res = await labourCategoryApi.createCategory({ name: newCatName.trim() });
      if (res.success && res.data) {
        const newId = res.data.id;
        const catRes = await labourCategoryApi.listCategories({ status: "ACTIVE", pageSize: 200 });
        const catList = extractCategoryList(catRes);
        setCategories(catList);
        setFormData((prev) => ({ ...prev, defaultCategoryId: newId }));
        setShowAddCategoryModal(false);
        setNewCatName("");
      }
    } catch (err: any) {
      setCatModalError(err?.response?.data?.message || err?.message || "Failed to create category.");
    } finally {
      setCreatingCat(false);
    }
  };

  const [viewMode, setViewMode] = useState<"CARD" | "TABLE">("TABLE");

  useEffect(() => {
    if (typeof window !== "undefined" && window.innerWidth < 768) {
      setViewMode("CARD");
    }
  }, []);

  const totalWork = labours.reduce((acc, l) => {
    const opBal = parseFloat(String(l.openingBalance || 0)) || 0;
    const workAmt = parseFloat(String(l.accountSummary?.totalWorkAmount || 0)) || 0;
    return acc + opBal + workAmt;
  }, 0);
  const totalPaid = labours.reduce((acc, l) => acc + (parseFloat(String(l.accountSummary?.totalPaidAmount || 0)) || 0), 0);
  const totalOutstanding = labours.reduce((acc, l) => acc + (parseFloat(String(l.accountSummary?.currentOutstanding || 0)) || 0), 0);

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Labour Accounts</h1>
          <p className="text-sm text-slate-500 mt-1">Manage labourers, view accounts and outstanding balances.</p>
        </div>
        <button
          onClick={() => setShowAddModal(true)}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#7A1F2B] hover:bg-[#621822] rounded-xl shadow-sm transition"
        >
          <Plus className="h-4 w-4" /> Add Labourer
        </button>
      </div>

      {/* Summary Row */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-200 border-l-4 border-l-purple-600 shadow-sm hover:shadow-md transition flex items-center gap-3">
          <div className="p-3 rounded-xl bg-purple-50 text-purple-600">
            <Users className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs text-slate-500 font-medium">Total Labourers</p>
            <p className="text-xl font-bold text-slate-900">{totalItems}</p>
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 border-l-4 border-l-blue-600 shadow-sm hover:shadow-md transition flex items-center gap-3">
          <div className="p-3 rounded-xl bg-blue-50 text-blue-600">
            <BadgeIndianRupee className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs text-slate-500 font-medium">Total Work Amount</p>
            <p className="text-xl font-bold text-slate-900">{formatCurrency(totalWork)}</p>
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 border-l-4 border-l-emerald-600 shadow-sm hover:shadow-md transition flex items-center gap-3">
          <div className="p-3 rounded-xl bg-emerald-50 text-emerald-600">
            <BadgeIndianRupee className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs text-slate-500 font-medium">Total Paid Amount</p>
            <p className="text-xl font-bold text-emerald-600">{formatCurrency(totalPaid)}</p>
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 border-l-4 border-l-rose-600 shadow-sm hover:shadow-md transition flex items-center gap-3">
          <div className="p-3 rounded-xl bg-rose-50 text-rose-600">
            <BadgeIndianRupee className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs text-slate-500 font-medium">Total Outstanding</p>
            <p className="text-xl font-bold text-rose-700">{formatCurrency(totalOutstanding)}</p>
          </div>
        </div>
      </div>

      {/* Filters & View Mode Bar */}
      <div className="bg-white p-3.5 sm:p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 sm:gap-4">
        {/* Row 1: Search input with clear button */}
        <div className="relative w-full sm:w-80 flex-shrink-0">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none" />
          <input
            type="text"
            placeholder="Search labour name or mobile..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            className="w-full h-10 pl-10 pr-9 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm font-medium text-slate-800 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#7A1F2B]/20 focus:border-[#7A1F2B] transition"
          />
          {search ? (
            <button
              type="button"
              onClick={() => {
                setSearch("");
                setPage(1);
              }}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-200/60 transition"
              title="Clear search"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          ) : null}
        </div>

        {/* Desktop Container for Row 2 & Row 3 on mobile */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full sm:w-auto">
          {/* Row 2 on mobile: Status Select & Reset Button */}
          <div className="flex items-center gap-2 w-full sm:w-auto">
            <div className="relative flex-1 sm:w-48">
              <Filter className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400 pointer-events-none" />
              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
                className="w-full h-10 pl-9 pr-7 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#7A1F2B]/20 focus:border-[#7A1F2B] cursor-pointer transition"
              >
                <option value="ALL">All Status</option>
                <option value="ACTIVE">Active Only</option>
                <option value="INACTIVE">Inactive Only</option>
              </select>
            </div>

            {/* Reset Button */}
            <button
              type="button"
              onClick={() => {
                setSearch("");
                setStatusFilter("ALL");
                setPage(1);
              }}
              disabled={!search && statusFilter === "ALL"}
              className={`h-10 w-10 flex-shrink-0 inline-flex items-center justify-center rounded-xl border transition ${
                search || statusFilter !== "ALL"
                  ? "bg-rose-50 border-rose-200 text-rose-600 hover:bg-rose-100 shadow-sm"
                  : "bg-slate-50 border-slate-200 text-slate-400 opacity-60 cursor-not-allowed"
              }`}
              title="Reset Filters"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
          </div>

          {/* Row 3 on mobile: Cards vs Table Segmented Toggle */}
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
      </div>

      {error ? (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm flex items-center gap-2">
          <AlertCircle className="h-5 w-5 flex-shrink-0" />
          <span>{error}</span>
        </div>
      ) : null}

      {/* VIEW MODE 1: PREMIUM CARDS VIEW */}
      {viewMode === "CARD" ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {loading ? (
            [...Array(6)].map((_, i) => (
              <div key={i} className="p-5 bg-white rounded-2xl border border-slate-200 animate-pulse space-y-3">
                <div className="h-5 bg-slate-200 rounded w-1/2"></div>
                <div className="h-4 bg-slate-200 rounded w-1/3"></div>
                <div className="h-12 bg-slate-100 rounded"></div>
              </div>
            ))
          ) : labours.length > 0 ? (
            labours.map((labour) => {
              const opBal = parseFloat(String(labour.openingBalance || 0)) || 0;
              const workVal = parseFloat(String(labour.accountSummary?.totalWorkAmount || 0)) || 0;
              const totWork = opBal + workVal;
              const bal = formatLabourBalance(labour.accountSummary?.currentOutstanding);

              return (
                <div key={labour.id} className="bg-white rounded-2xl border border-slate-200 border-l-4 border-l-[#7A1F2B] shadow-sm hover:shadow-md transition p-5 flex flex-col justify-between space-y-4">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <Link href={`/dashboard/labour/accounts/${labour.id}`} className="text-base font-bold text-slate-900 hover:underline text-[#7A1F2B]">
                          {labour.name}
                        </Link>
                        <p className="text-xs text-slate-500 mt-0.5">{labour.mobile ? `📱 ${labour.mobile}` : "No Mobile"}</p>
                      </div>
                      <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold ${labour.status === "ACTIVE" ? "bg-emerald-50 text-emerald-700 border border-emerald-200" : "bg-slate-100 text-slate-600 border border-slate-200"}`}>
                        {labour.status}
                      </span>
                    </div>

                    <div className="mt-4 grid grid-cols-2 gap-2 bg-slate-50 p-3 rounded-xl text-xs">
                      <div>
                        <span className="text-slate-500 block">Opening Bal</span>
                        <span className="font-semibold text-slate-900">{formatCurrency(labour.openingBalance)}</span>
                      </div>
                      <div>
                        <span className="text-slate-500 block">Category</span>
                        <span className="font-semibold text-slate-900">{labour.defaultCategory?.name || "-"}</span>
                      </div>
                      <div>
                        <span className="text-slate-500 block">Total Work</span>
                        <span className="font-semibold text-slate-900">{formatCurrency(totWork)}</span>
                      </div>
                      <div>
                        <span className="text-slate-500 block">Total Paid</span>
                        <span className="font-semibold text-emerald-600">{formatCurrency(labour.accountSummary?.totalPaidAmount)}</span>
                      </div>
                    </div>

                    <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-500">Current Outstanding</span>
                      <span className={`text-base font-bold ${bal.colorClass}`}>{bal.text}</span>
                    </div>
                  </div>

                  <Link
                    href={`/dashboard/labour/accounts/${labour.id}`}
                    className="w-full py-2 px-4 text-xs font-bold text-center text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition flex items-center justify-center gap-1.5"
                  >
                    <Eye className="h-3.5 w-3.5" /> View Account Statement
                  </Link>
                </div>
              );
            })
          ) : (
            <div className="col-span-full p-12 bg-white rounded-2xl border border-slate-200 text-center text-slate-400 text-sm">
              No labour accounts found. Click "+ Add Labourer" to create one.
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
                  <th className="py-3.5 px-4">Labourer</th>
                  <th className="py-3.5 px-4">Mobile</th>
                  <th className="py-3.5 px-4 text-center">Opening Balance (₹)</th>
                  <th className="py-3.5 px-4">Default Category</th>
                  <th className="py-3.5 px-4 text-right">Work Amount (₹)</th>
                  <th className="py-3.5 px-4 text-right">Paid Amount (₹)</th>
                  <th className="py-3.5 px-4 text-right">Outstanding (₹)</th>
                  <th className="py-3.5 px-4 text-center">Status</th>
                  <th className="py-3.5 px-4 text-center">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {loading ? (
                  [...Array(5)].map((_, i) => (
                    <tr key={i} className="animate-pulse">
                      <td colSpan={9} className="py-4 px-4"><div className="h-4 bg-slate-200 rounded"></div></td>
                    </tr>
                  ))
                ) : labours.length > 0 ? (
                  labours.map((labour) => (
                    <tr key={labour.id} className="hover:bg-slate-50/80 transition">
                      <td className="py-3.5 px-4 font-semibold text-slate-900">
                        <Link href={`/dashboard/labour/accounts/${labour.id}`} className="hover:underline text-[#7A1F2B]">
                          {labour.name}
                        </Link>
                      </td>
                      <td className="py-3.5 px-4 text-slate-600">{labour.mobile || "-"}</td>
                      <td className="py-3.5 px-4 text-center font-medium text-slate-900">
                        {formatCurrency(labour.openingBalance)}
                      </td>
                      <td className="py-3.5 px-4 text-slate-600">{labour.defaultCategory?.name || "-"}</td>
                      <td className="py-3.5 px-4 text-right font-semibold text-slate-900">
                        {formatCurrency((parseFloat(String(labour.openingBalance || 0)) || 0) + (parseFloat(String(labour.accountSummary?.totalWorkAmount || 0)) || 0))}
                      </td>
                      <td className="py-3.5 px-4 text-right font-medium text-emerald-600">
                        {formatCurrency(labour.accountSummary?.totalPaidAmount)}
                      </td>
                      <td className="py-3.5 px-4 text-right font-bold">
                        {(() => {
                          const bal = formatLabourBalance(labour.accountSummary?.currentOutstanding);
                          return <span className={bal.colorClass}>{bal.text}</span>;
                        })()}
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold ${labour.status === "ACTIVE"
                              ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                              : "bg-slate-100 text-slate-600 border border-slate-200"
                            }`}
                        >
                          {labour.status}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        <Link
                          href={`/dashboard/labour/accounts/${labour.id}`}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition"
                        >
                          <Eye className="h-3.5 w-3.5" /> View Account
                        </Link>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={9} className="py-12 text-center text-slate-400">
                      No labour accounts found. Click "+ Add Labourer" to create one.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add Labour Modal */}
      {showAddModal ? (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
          <div
            className="bg-white rounded-2xl shadow-xl max-w-lg w-full border border-slate-200 animate-in fade-in zoom-in duration-150 flex flex-col overflow-hidden"
            style={{ maxHeight: 'calc(100dvh - 1.5rem)' }}
          >
            <div className="p-4 sm:p-5 border-b border-slate-100 flex items-center justify-between bg-slate-50 flex-shrink-0">
              <h2 className="text-base sm:text-lg font-bold text-slate-900">Add New Labourer</h2>
              <button
                onClick={() => setShowAddModal(false)}
                className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-200 transition"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleAddSubmit} className="flex flex-col flex-1 overflow-hidden min-h-0">
              <div className="p-4 sm:p-6 space-y-4 overflow-y-auto flex-1 min-h-0">
                {formError ? (
                  <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
                    <AlertCircle className="h-4 w-4 flex-shrink-0" />
                    <span>{formError}</span>
                  </div>
                ) : null}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <div className="flex items-center justify-between mb-1 min-h-[20px]">
                      <label className="block text-xs font-semibold text-slate-700">Plant *</label>
                    </div>
                    <select
                      value={formData.plantId}
                      onChange={(e) => setFormData({ ...formData, plantId: e.target.value })}
                      className="w-full h-10 px-3 py-2 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-[#7A1F2B]"
                      required
                    >
                      {plants.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1 min-h-[20px]">
                      <label className="block text-xs font-semibold text-slate-700">Labourer Name *</label>
                    </div>
                    <input
                      type="text"
                      placeholder="e.g. Ramesh Kumar"
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      className="w-full h-10 px-3 py-2 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-[#7A1F2B]"
                      required
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <div className="flex items-center justify-between mb-1 min-h-[20px]">
                      <label className="block text-xs font-semibold text-slate-700">Mobile (Optional)</label>
                    </div>
                    <input
                      type="text"
                      placeholder="e.g. 9876543210"
                      value={formData.mobile}
                      onChange={(e) => setFormData({ ...formData, mobile: e.target.value })}
                      className="w-full h-10 px-3 py-2 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-[#7A1F2B]"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between gap-1 mb-1 min-h-[20px]">
                      <label className="block text-xs font-semibold text-slate-700">Work Category</label>
                      <button
                        type="button"
                        onClick={() => setShowAddCategoryModal(true)}
                        className="text-[11px] font-bold text-[#7A1F2B] hover:text-[#621822] whitespace-nowrap flex-shrink-0 hover:underline"
                      >
                        + New Category
                      </button>
                    </div>
                    <select
                      value={formData.defaultCategoryId}
                      onChange={(e) => setFormData({ ...formData, defaultCategoryId: e.target.value })}
                      className="w-full h-10 px-3 py-2 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-[#7A1F2B]"
                    >
                      <option value="">None (Select at work entry)</option>
                      {categories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Default Daily Rate (₹)</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      placeholder="e.g. 800"
                      value={formData.defaultDailyRate}
                      onChange={(e) => setFormData({ ...formData, defaultDailyRate: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-[#7A1F2B]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Opening Balance (₹)</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      placeholder="e.g. 2000 (Owed to labour)"
                      value={formData.openingBalance}
                      onChange={(e) => setFormData({ ...formData, openingBalance: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-[#7A1F2B]"
                    />
                    <p className="text-[11px] text-slate-400 mt-1">Amount BrickOps currently owes to labourer.</p>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Joining Date</label>
                  <input
                    type="date"
                    value={formData.joiningDate}
                    onChange={(e) => setFormData({ ...formData, joiningDate: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-[#7A1F2B]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Address / Remarks</label>
                  <textarea
                    rows={2}
                    placeholder="Address or notes..."
                    value={formData.address}
                    onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-[#7A1F2B]"
                  ></textarea>
                </div>
              </div>

              <div className="p-4 border-t border-slate-100 bg-white flex items-center justify-end gap-3 flex-shrink-0">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100 rounded-xl transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 text-sm font-semibold text-white bg-[#7A1F2B] hover:bg-[#621822] rounded-xl shadow-sm transition disabled:opacity-50"
                >
                  {submitting ? "Saving..." : "Save Labourer"}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {/* Add New Category Modal */}
      {showAddCategoryModal ? (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white rounded-2xl shadow-xl max-w-sm w-full p-5 sm:p-6 border border-slate-200 animate-in fade-in zoom-in duration-150 overflow-y-auto" style={{ maxHeight: 'calc(100dvh - 1.5rem)' }}>
            <h2 className="text-base font-bold text-slate-900 mb-3">Add New Labour Category</h2>
            {catModalError ? (
              <div className="p-3 mb-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center justify-between shadow-sm">
                <span>{catModalError}</span>
                <button onClick={() => setCatModalError(null)} className="text-red-600 hover:text-red-800">
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : null}
            <form onSubmit={handleAddCategorySubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Category Name *</label>
                <input
                  type="text"
                  placeholder="e.g. Machine Cleaning"
                  value={newCatName}
                  onChange={(e) => setNewCatName(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-[#7A1F2B]"
                  required
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddCategoryModal(false)}
                  className="px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100 rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creatingCat}
                  className="px-5 py-2 text-sm font-semibold text-white bg-[#7A1F2B] hover:bg-[#621822] rounded-xl shadow-sm transition disabled:opacity-50"
                >
                  {creatingCat ? "Creating..." : "Create Category"}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
