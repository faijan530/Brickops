"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Receipt,
  Plus,
  Filter,
  RotateCcw,
  AlertCircle,
  CheckCircle,
  X,
  Calendar,
  Save,
  Trash2,
  Building2,
  ChevronDown,
  Users,
  UserCheck,
  History
} from "lucide-react";
import { labourApi, labourCategoryApi, extractCategoryList, LabourDto, LabourWorkEntryDto, LabourWorkType, LabourEntryMode } from "@/modules/labour/api";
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

export default function LabourWorkEntriesPage() {
  const [activeTab, setActiveTab] = useState<"SINGLE" | "BULK" | "HISTORY">("BULK");

  // Auxiliary data
  const [plants, setPlants] = useState<Array<{ id: string; name: string }>>([]);
  const [labours, setLabours] = useState<LabourDto[]>([]);
  const [categories, setCategories] = useState<Array<{ id: string; name: string }>>([]);
  const [catModalError, setCatModalError] = useState<string | null>(null);

  // Common Selection
  const [selectedPlantId, setSelectedPlantId] = useState("");
  const [selectedCategoryId, setSelectedCategoryId] = useState("");
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split("T")[0]);

  // Single Work Form state
  const [entryMode, setEntryMode] = useState<LabourEntryMode>("DAY_WISE");
  const [customWorkAmount, setCustomWorkAmount] = useState("");
  const [singleForm, setSingleForm] = useState({
    labourId: "",
    workType: "FULL_DAY" as LabourWorkType,
    rate: "",
    calculatedAmount: "",
    finalAmount: "",
    remarks: ""
  });

  // Bulk Work Entry Grid state
  const [bulkRows, setBulkRows] = useState<
    Array<{
      labourId: string;
      labourName: string;
      workType: LabourWorkType;
      rate: string;
      calculatedAmount: string;
      finalAmount: string;
      remarks: string;
      included: boolean;
    }>
  >([]);

  // History state
  const [historyEntries, setHistoryEntries] = useState<LabourWorkEntryDto[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyPage, setHistoryPage] = useState(1);
  const [historyTotal, setHistoryTotal] = useState(0);
  const [historyViewMode, setHistoryViewMode] = useState<"CARD" | "TABLE">("TABLE");
  const [historyPlantId, setHistoryPlantId] = useState("");
  const [historyCategoryId, setHistoryCategoryId] = useState("");
  const [datePreset, setDatePreset] = useState<DatePreset>("ALL");
  const [customStartDate, setCustomStartDate] = useState("");
  const [customEndDate, setCustomEndDate] = useState("");
  const [showReversed, setShowReversed] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined" && window.innerWidth < 768) {
      setHistoryViewMode("CARD");
    }
  }, []);

  // Status & Notifications
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Add Category Modal
  const [showAddCategoryModal, setShowAddCategoryModal] = useState(false);
  const [newCatName, setNewCatName] = useState("");

  // Reversal Modal
  const [reversalTarget, setReversalTarget] = useState<LabourWorkEntryDto | null>(null);
  const [reversalReason, setReversalReason] = useState("");

  useEffect(() => {
    fetchAuxiliaryData();
  }, []);

  useEffect(() => {
    if (selectedPlantId) {
      fetchLaboursForPlant(selectedPlantId);
    }
  }, [selectedPlantId]);

  useEffect(() => {
    if (activeTab === "HISTORY") {
      fetchHistory();
    }
  }, [activeTab, historyPage, historyPlantId, historyCategoryId]);

  const fetchAuxiliaryData = async () => {
    setLoading(true);
    try {
      // 1. Fetch plants independently
      try {
        const plantsRes = await apiClient.get("/plants");
        if (plantsRes.data?.data) {
          const plantList = Array.isArray(plantsRes.data.data) ? plantsRes.data.data : plantsRes.data.data.items || [];
          setPlants(plantList);
          if (plantList.length > 0) {
            setSelectedPlantId((prev) => prev || plantList[0].id);
          }
        }
      } catch (err) {
        console.error("Failed to fetch plants:", err);
      }

      // 2. Fetch categories independently (Strict LabourCategory only)
      try {
        const catRes = await labourCategoryApi.listCategories({ status: "ACTIVE", pageSize: 200 });
        const catList = extractCategoryList(catRes);
        setCategories(catList);
        if (catList.length > 0) {
          setSelectedCategoryId((prev) => prev || catList[0].id);
        }
      } catch (err) {
        console.error("Failed to load labour categories:", err);
      }
    } finally {
      setLoading(false);
    }
  };

  const fetchLaboursForPlant = async (plantId: string) => {
    try {
      const res = await labourApi.listLabours({ plantId, status: "ACTIVE", pageSize: 200 });
      if (res.success && res.data) {
        const items: LabourDto[] = res.data.items || [];
        setLabours(items);
        if (items.length > 0) {
          const rateVal = items[0].defaultDailyRate ? String(items[0].defaultDailyRate) : "";
          const defCatId = items[0].defaultLabourCategoryId || items[0].defaultCategoryId;
          setSingleForm((prev) => ({
            ...prev,
            labourId: items[0].id,
            rate: rateVal,
            calculatedAmount: rateVal,
            finalAmount: rateVal
          }));
          if (defCatId) {
            setSelectedCategoryId(defCatId);
          }
        }

        // Initialize bulk grid rows
        const rows = items.map((l) => {
          const defaultRate = l.defaultDailyRate ? String(l.defaultDailyRate) : "800";
          return {
            labourId: l.id,
            labourName: l.name,
            workType: "FULL_DAY" as LabourWorkType,
            rate: defaultRate,
            calculatedAmount: defaultRate,
            finalAmount: defaultRate,
            remarks: "",
            included: true
          };
        });
        setBulkRows(rows);
      }
    } catch (_e) { }
  };

  const fetchHistory = async () => {
    setHistoryLoading(true);
    try {
      const res = await labourApi.listWorkEntries({
        page: historyPage,
        pageSize: 20,
        plantId: historyPlantId || undefined,
        categoryId: historyCategoryId || undefined
      });
      if (res.success && res.data) {
        setHistoryEntries(res.data.items || []);
        setHistoryTotal(res.data.total || 0);
      }
    } catch (_e) {
    } finally {
      setHistoryLoading(false);
    }
  };

  const calculateAmount = (workType: LabourWorkType, rateStr: string) => {
    const rate = parseFloat(rateStr) || 0;
    if (workType === "HALF_DAY") return (rate * 0.5).toFixed(2);
    if (workType === "QUARTER_DAY") return (rate * 0.25).toFixed(2);
    return rate.toFixed(2);
  };

  const handleSingleWorkTypeChange = (type: LabourWorkType) => {
    const calc = calculateAmount(type, singleForm.rate);
    setSingleForm((prev) => ({
      ...prev,
      workType: type,
      calculatedAmount: calc,
      finalAmount: calc
    }));
  };

  const handleSingleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!singleForm.labourId || !selectedCategoryId || !selectedPlantId) {
      setError("Please fill all required fields.");
      return;
    }
    setSubmitting(true);
    setError(null);
    setSuccessMsg(null);
    try {
      const isCustom = entryMode === "CUSTOM_WORK";
      const finalVal = isCustom ? parseFloat(customWorkAmount) || 0 : parseFloat(singleForm.finalAmount) || 0;

      const res = await labourApi.createWorkEntry({
        plantId: selectedPlantId,
        labourId: singleForm.labourId,
        workDate: selectedDate,
        categoryId: selectedCategoryId,
        entryMode,
        workType: isCustom ? "CUSTOM" : singleForm.workType,
        rate: isCustom ? 0 : parseFloat(singleForm.rate) || 0,
        calculatedAmount: isCustom ? finalVal : parseFloat(singleForm.calculatedAmount) || 0,
        finalAmount: finalVal,
        remarks: singleForm.remarks || undefined
      });
      if (res.success) {
        setSuccessMsg(isCustom ? "Custom work entry recorded successfully!" : "Labour work entry recorded successfully!");
        setSingleForm((prev) => ({ ...prev, remarks: "" }));
        setActiveTab("HISTORY");
        fetchHistory();
      }
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || "Failed to record work entry.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleBulkRowChange = (index: number, field: string, value: any) => {
    setBulkRows((prev) => {
      const copy = [...prev];
      const row = { ...copy[index], [field]: value };

      if (field === "workType" || field === "rate") {
        const calc = calculateAmount(row.workType, row.rate);
        row.calculatedAmount = calc;
        row.finalAmount = calc;
      }
      copy[index] = row;
      return copy;
    });
  };

  const handleBulkSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const activeRows = bulkRows.filter((r) => r.included);
    if (activeRows.length === 0) {
      setError("Please select at least one labourer to record work.");
      return;
    }
    if (!selectedCategoryId || !selectedPlantId) {
      setError("Please select plant and work category.");
      return;
    }

    setSubmitting(true);
    setError(null);
    setSuccessMsg(null);

    try {
      const payloadEntries = activeRows.map((r) => ({
        labourId: r.labourId,
        workType: r.workType,
        rate: parseFloat(r.rate) || 0,
        calculatedAmount: parseFloat(r.calculatedAmount) || 0,
        finalAmount: parseFloat(r.finalAmount) || 0,
        remarks: r.remarks || undefined
      }));

      const res = await labourApi.createBulkWorkEntries({
        plantId: selectedPlantId,
        workDate: selectedDate,
        categoryId: selectedCategoryId,
        entries: payloadEntries
      });

      if (res.success) {
        setSuccessMsg(`Bulk daily work entries recorded for ${activeRows.length} labourers!`);
      }
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || "Failed to record bulk work entries.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddCategorySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatName.trim()) return;
    try {
      setCatModalError(null);
      const res = await labourCategoryApi.createCategory({ name: newCatName.trim() });
      if (res.success && res.data) {
        const newCat = res.data;
        setCategories((prev) => [...prev, newCat]);
        setSelectedCategoryId(newCat.id);
        setShowAddCategoryModal(false);
        setNewCatName("");
        setCatModalError(null);
      }
    } catch (err: any) {
      setCatModalError(err?.userMessage || err?.response?.data?.message || err?.message || "Failed to create category");
    }
  };

  const handleReversalSubmit = async () => {
    if (!reversalTarget || !reversalReason.trim()) return;
    setSubmitting(true);
    try {
      const res = await labourApi.reverseWorkEntry(reversalTarget.id, reversalReason.trim());
      if (res.success) {
        setReversalTarget(null);
        setReversalReason("");
        fetchHistory();
      }
    } catch (err: any) {
      setError(err?.response?.data?.message || "Failed to reverse work entry");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900">Labour Work Entries</h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">Record daily work performed by plant labourers.</p>
        </div>

        {/* Tabs - Clear & responsive on Mobile */}
        <div className="grid grid-cols-3 p-1.5 bg-slate-100/90 rounded-2xl border border-slate-200 w-full md:w-auto gap-1">
          <button
            type="button"
            onClick={() => setActiveTab("BULK")}
            className={`px-2 sm:px-4 py-2.5 text-xs font-bold rounded-xl transition inline-flex items-center justify-center gap-1.5 whitespace-nowrap ${
              activeTab === "BULK"
                ? "bg-white text-[#7A1F2B] shadow-sm"
                : "text-slate-600 hover:text-slate-900 hover:bg-slate-200/50"
            }`}
          >
            <Users className="h-3.5 w-3.5 flex-shrink-0" />
            <span>
              <span className="sm:hidden">Bulk Entry</span>
              <span className="hidden sm:inline">Bulk Daily Entry</span>
            </span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("SINGLE")}
            className={`px-2 sm:px-4 py-2.5 text-xs font-bold rounded-xl transition inline-flex items-center justify-center gap-1.5 whitespace-nowrap ${
              activeTab === "SINGLE"
                ? "bg-white text-[#7A1F2B] shadow-sm"
                : "text-slate-600 hover:text-slate-900 hover:bg-slate-200/50"
            }`}
          >
            <UserCheck className="h-3.5 w-3.5 flex-shrink-0" />
            <span>Single Entry</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("HISTORY")}
            className={`px-2 sm:px-4 py-2.5 text-xs font-bold rounded-xl transition inline-flex items-center justify-center gap-1.5 whitespace-nowrap ${
              activeTab === "HISTORY"
                ? "bg-white text-[#7A1F2B] shadow-sm"
                : "text-slate-600 hover:text-slate-900 hover:bg-slate-200/50"
            }`}
          >
            <History className="h-3.5 w-3.5 flex-shrink-0" />
            <span>
              <span className="sm:hidden">History</span>
              <span className="hidden sm:inline">Work History</span>
            </span>
          </button>
        </div>
      </div>

      {/* Notifications */}
      {successMsg ? (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex items-center justify-between shadow-sm">
          <div className="flex items-center gap-2">
            <CheckCircle className="h-5 w-5 text-emerald-600 flex-shrink-0" />
            <span>{successMsg}</span>
          </div>
          <button onClick={() => setSuccessMsg(null)} className="text-emerald-600 hover:text-emerald-800">
            <X className="h-4 w-4" />
          </button>
        </div>
      ) : null}

      {error ? (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm flex items-center justify-between shadow-sm">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-5 w-5 text-red-600 flex-shrink-0" />
            <span>{error}</span>
          </div>
          <button onClick={() => setError(null)} className="text-red-600 hover:text-red-800">
            <X className="h-4 w-4" />
          </button>
        </div>
      ) : null}

      {/* Top Common Controls Bar (Plant, Date, Work Category) - Perfectly aligned on Desktop */}
      {activeTab !== "HISTORY" ? (
        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-sm grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
          <div>
            <div className="min-h-[20px] mb-1 flex items-center">
              <label className="block text-xs font-semibold text-slate-700">Plant *</label>
            </div>
            <select
              value={selectedPlantId}
              onChange={(e) => setSelectedPlantId(e.target.value)}
              className="w-full h-10 px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium focus:bg-white focus:ring-2 focus:ring-[#7A1F2B]"
            >
              {plants.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <div className="min-h-[20px] mb-1 flex items-center">
              <label className="block text-xs font-semibold text-slate-700">Work Date *</label>
            </div>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="w-full h-10 px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium focus:bg-white focus:ring-2 focus:ring-[#7A1F2B]"
            />
          </div>

          <div>
            <div className="min-h-[20px] mb-1 flex items-center justify-between">
              <label className="block text-xs font-semibold text-slate-700">Work Category *</label>
              <button
                type="button"
                onClick={() => setShowAddCategoryModal(true)}
                className="text-[11px] font-semibold text-[#7A1F2B] hover:underline"
              >
                + New Category
              </button>
            </div>
            <select
              value={selectedCategoryId}
              onChange={(e) => setSelectedCategoryId(e.target.value)}
              className="w-full h-10 px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium focus:bg-white focus:ring-2 focus:ring-[#7A1F2B]"
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      ) : null}

      {/* TAB 1: BULK DAILY WORK ENTRY GRID */}
      {activeTab === "BULK" ? (
        <form onSubmit={handleBulkSubmit} className="space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            {/* Header - Responsive Layout */}
            <div className="p-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-slate-50/50">
              <div>
                <h2 className="text-sm font-bold text-slate-900">Bulk Daily Work Grid</h2>
                <p className="text-xs text-slate-500">Record work for active labourers on {formatDate(selectedDate)}</p>
              </div>
              <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-700 border border-slate-200 self-start sm:self-auto">
                {bulkRows.filter((r) => r.included).length} labourers selected
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-semibold uppercase text-slate-500 bg-slate-50">
                    <th className="py-3 px-4 w-12 text-center">Include</th>
                    <th className="py-3 px-4 min-w-[160px]">Labourer</th>
                    <th className="py-3 px-4 min-w-[200px]">Work Type</th>
                    <th className="py-3 px-4 w-32 text-right">Rate (₹/Day)</th>
                    <th className="py-3 px-4 w-32 text-right">Calculated</th>
                    <th className="py-3 px-4 w-36 text-right">Final Amount (₹)</th>
                    <th className="py-3 px-4 min-w-[160px]">Remarks</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {bulkRows.length > 0 ? (
                    bulkRows.map((row, idx) => (
                      <tr key={row.labourId} className={`hover:bg-slate-50/80 transition ${!row.included ? "opacity-50" : ""}`}>
                        <td className="py-3 px-4 text-center">
                          <input
                            type="checkbox"
                            checked={row.included}
                            onChange={(e) => handleBulkRowChange(idx, "included", e.target.checked)}
                            className="h-4 w-4 text-[#7A1F2B] rounded border-slate-300 focus:ring-[#7A1F2B]"
                          />
                        </td>
                        <td className="py-3 px-4 font-semibold text-slate-900">{row.labourName}</td>
                        <td className="py-3 px-4">
                          <div className="grid grid-cols-4 gap-1">
                            {(["FULL_DAY", "HALF_DAY", "QUARTER_DAY", "CUSTOM"] as const).map((type) => (
                              <button
                                key={type}
                                type="button"
                                disabled={!row.included}
                                onClick={() => handleBulkRowChange(idx, "workType", type)}
                                className={`py-1 text-[11px] font-semibold rounded-lg border transition ${row.workType === type
                                    ? "bg-[#7A1F2B] text-white border-[#7A1F2B]"
                                    : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                                  }`}
                              >
                                {type === "FULL_DAY" ? "Full" : type === "HALF_DAY" ? "Half" : type === "QUARTER_DAY" ? "Qtr" : "Custom"}
                              </button>
                            ))}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <input
                            type="number"
                            step="0.01"
                            disabled={!row.included}
                            value={row.rate}
                            onChange={(e) => handleBulkRowChange(idx, "rate", e.target.value)}
                            className="w-24 px-2 py-1 bg-slate-50 border border-slate-200 rounded-lg text-sm text-right focus:bg-white focus:ring-2 focus:ring-[#7A1F2B]"
                          />
                        </td>
                        <td className="py-3 px-4 text-right font-medium text-slate-500">{formatCurrency(row.calculatedAmount)}</td>
                        <td className="py-3 px-4 text-right">
                          <input
                            type="number"
                            step="0.01"
                            disabled={!row.included}
                            value={row.finalAmount}
                            onChange={(e) => handleBulkRowChange(idx, "finalAmount", e.target.value)}
                            className="w-28 px-2 py-1 bg-white border border-slate-300 font-bold text-slate-900 rounded-lg text-sm text-right focus:ring-2 focus:ring-[#7A1F2B]"
                          />
                        </td>
                        <td className="py-3 px-4">
                          <input
                            type="text"
                            disabled={!row.included}
                            placeholder="Optional notes"
                            value={row.remarks}
                            onChange={(e) => handleBulkRowChange(idx, "remarks", e.target.value)}
                            className="w-full px-2 py-1 bg-slate-50 border border-slate-200 rounded-lg text-xs focus:bg-white focus:ring-2 focus:ring-[#7A1F2B]"
                          />
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-slate-400">
                        No active labourers found for this plant.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* Footer - Stacked on Mobile to Prevent Overlap */}
            <div className="p-4 bg-slate-50 border-t border-slate-100 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
              <span className="text-xs text-slate-600 font-medium">
                Total Accrued Amount:{" "}
                <span className="font-bold text-slate-900 text-sm sm:text-base ml-1">
                  {formatCurrency(
                    bulkRows
                      .filter((r) => r.included)
                      .reduce((acc, r) => acc + (parseFloat(r.finalAmount) || 0), 0)
                  )}
                </span>
              </span>

              <button
                type="submit"
                disabled={submitting || bulkRows.filter((r) => r.included).length === 0}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-2.5 text-sm font-bold text-white bg-[#7A1F2B] hover:bg-[#621822] rounded-xl shadow-sm transition disabled:opacity-50"
              >
                <Save className="h-4 w-4" />
                {submitting ? "Saving All..." : "Save All Work Entries"}
              </button>
            </div>
          </div>
        </form>
      ) : null}

      {/* TAB 2: SINGLE WORK ENTRY FORM */}
      {activeTab === "SINGLE" ? (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-md p-5 sm:p-7 max-w-2xl mx-auto">
          <div className="flex flex-col gap-3 mb-5 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-base sm:text-lg font-bold text-slate-900">Record Single Work Entry</h2>
              <p className="text-xs text-slate-500 mt-0.5">Choose Day Wise for daily rate calculation or Custom Work for task-based amounts.</p>
            </div>

            {/* Mode Selector Toggle */}
            <div className="grid grid-cols-2 p-1 bg-slate-100 rounded-xl border border-slate-200 w-full sm:w-auto min-w-[200px]">
              <button
                type="button"
                onClick={() => setEntryMode("DAY_WISE")}
                className={`py-2 px-3 text-xs font-bold rounded-lg transition text-center whitespace-nowrap ${entryMode === "DAY_WISE" ? "bg-white text-[#7A1F2B] shadow-sm border border-slate-200/60" : "text-slate-600 hover:text-slate-900"
                  }`}
              >
                Day Wise
              </button>
              <button
                type="button"
                onClick={() => setEntryMode("CUSTOM_WORK")}
                className={`py-2 px-3 text-xs font-bold rounded-lg transition text-center whitespace-nowrap ${entryMode === "CUSTOM_WORK" ? "bg-white text-[#7A1F2B] shadow-sm border border-slate-200/60" : "text-slate-600 hover:text-slate-900"
                  }`}
              >
                Custom Work
              </button>
            </div>
          </div>

          <form onSubmit={handleSingleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Labourer *</label>
              <select
                value={singleForm.labourId}
                onChange={(e) => {
                  const selectedLab = labours.find((l) => l.id === e.target.value);
                  const rateVal = selectedLab?.defaultDailyRate ? String(selectedLab.defaultDailyRate) : "800";
                  const calc = calculateAmount(singleForm.workType, rateVal);
                  setSingleForm({
                    ...singleForm,
                    labourId: e.target.value,
                    rate: rateVal,
                    calculatedAmount: calc,
                    finalAmount: calc
                  });
                  const defCatId = selectedLab?.defaultLabourCategoryId || selectedLab?.defaultCategoryId;
                  if (defCatId) {
                    setSelectedCategoryId(defCatId);
                  }
                }}
                className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-[#7A1F2B]"
                required
              >
                {labours.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name} ({l.mobile || "No Mobile"})
                  </option>
                ))}
              </select>
            </div>

            {entryMode === "DAY_WISE" ? (
              <>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Work Type *</label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-3">
                    {(["FULL_DAY", "HALF_DAY", "QUARTER_DAY", "CUSTOM"] as const).map((type) => (
                      <button
                        key={type}
                        type="button"
                        onClick={() => handleSingleWorkTypeChange(type)}
                        className={`py-2.5 px-2 text-xs font-semibold rounded-xl border transition text-center truncate ${singleForm.workType === type
                            ? "bg-[#7A1F2B] text-white border-[#7A1F2B]"
                            : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                          }`}
                      >
                        {type === "CUSTOM" ? "Other" : type.replace("_", " ")}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Rate (₹/Day) *</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={singleForm.rate}
                      onChange={(e) => {
                        const calc = calculateAmount(singleForm.workType, e.target.value);
                        setSingleForm({ ...singleForm, rate: e.target.value, calculatedAmount: calc, finalAmount: calc });
                      }}
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-[#7A1F2B]"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Calculated Suggestion</label>
                    <input
                      type="text"
                      disabled
                      value={formatCurrency(singleForm.calculatedAmount)}
                      className="w-full px-3 py-2 bg-slate-100 border border-slate-200 rounded-xl text-sm font-semibold text-slate-600"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Final Work Amount (₹) *</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={singleForm.finalAmount}
                      onChange={(e) => setSingleForm({ ...singleForm, finalAmount: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-300 font-bold text-slate-900 rounded-xl text-sm focus:ring-2 focus:ring-[#7A1F2B]"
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
                  value={customWorkAmount}
                  onChange={(e) => setCustomWorkAmount(e.target.value)}
                  className="w-full px-3.5 py-2.5 border border-slate-300 font-bold text-slate-900 rounded-xl text-base focus:ring-2 focus:ring-[#7A1F2B]"
                  required
                />
                <p className="text-[11px] text-slate-500 mt-1">Direct task-based payable amount (e.g. tractor loading or challi stacking).</p>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {entryMode === "CUSTOM_WORK" ? "Description / Work Details" : "Remarks"}
              </label>
              <textarea
                rows={2}
                placeholder={entryMode === "CUSTOM_WORK" ? "e.g. Loaded 3 tractors @ ₹400 each or 15 patra challi" : "Optional work details..."}
                value={singleForm.remarks}
                onChange={(e) => setSingleForm({ ...singleForm, remarks: e.target.value })}
                className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-[#7A1F2B]"
              ></textarea>
            </div>

            <div className="pt-4 border-t border-slate-100 flex justify-end">
              <button
                type="submit"
                disabled={submitting}
                className="w-full sm:w-auto px-6 py-2.5 text-sm font-bold text-white bg-[#7A1F2B] hover:bg-[#621822] rounded-xl shadow-sm transition disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {submitting ? "Saving..." : "Save Work Entry"}
              </button>
            </div>
          </form>
        </div>
      ) : null}

      {/* TAB 3: WORK HISTORY TABLE & CARDS */}
      {activeTab === "HISTORY" ? (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden p-4 sm:p-6 space-y-4">
          <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <h2 className="text-base sm:text-lg font-bold text-slate-900">Work Entries History</h2>
              <p className="text-xs text-slate-500 mt-0.5">Historical list of recorded work entries</p>
            </div>

            <div className="w-full flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5">
              {/* Plant Filter */}
              <div className="relative w-full sm:w-auto inline-flex items-center">
                <Building2 className="absolute left-3 h-4 w-4 text-slate-400 pointer-events-none" />
                <select
                  value={historyPlantId}
                  onChange={(e) => {
                    setHistoryPlantId(e.target.value);
                    setHistoryPage(1);
                  }}
                  className="w-full sm:w-auto h-10 pl-9 pr-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 hover:bg-white hover:border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#7A1F2B] cursor-pointer transition"
                >
                  <option value="">All Plants</option>
                  {plants.map((p) => (
                    <option key={p.id} value={p.id}>{p.name}</option>
                  ))}
                </select>
              </div>

              {/* Category Filter */}
              <div className="relative w-full sm:w-auto inline-flex items-center">
                <Filter className="absolute left-3 h-4 w-4 text-slate-400 pointer-events-none" />
                <select
                  value={historyCategoryId}
                  onChange={(e) => {
                    setHistoryCategoryId(e.target.value);
                    setHistoryPage(1);
                  }}
                  className="w-full sm:w-auto h-10 pl-9 pr-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 hover:bg-white hover:border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#7A1F2B] cursor-pointer transition"
                >
                  <option value="">All Categories</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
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
                  onClick={() => setHistoryViewMode("CARD")}
                  className={`flex-1 sm:flex-none h-full px-4 text-xs font-bold rounded-lg transition ${
                    historyViewMode === "CARD" ? "bg-white text-[#7A1F2B] shadow-sm" : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  Cards
                </button>
                <button
                  type="button"
                  onClick={() => setHistoryViewMode("TABLE")}
                  className={`flex-1 sm:flex-none h-full px-4 text-xs font-bold rounded-lg transition ${
                    historyViewMode === "TABLE" ? "bg-white text-[#7A1F2B] shadow-sm" : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  Table
                </button>
              </div>
            </div>
          </div>

          {(() => {
            const filteredHistoryEntries = historyEntries.filter((entry) => {
              if (!showReversed && entry.status === "REVERSED") return false;
              return isDateInPresetRange(entry.workDate, datePreset, customStartDate, customEndDate);
            });

            return historyViewMode === "CARD" ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {historyLoading ? (
                  [...Array(6)].map((_, i) => (
                    <div key={i} className="p-4 bg-white rounded-2xl border border-slate-200 animate-pulse space-y-2">
                      <div className="h-4 bg-slate-200 rounded w-1/2"></div>
                      <div className="h-4 bg-slate-200 rounded w-1/3"></div>
                    </div>
                  ))
                ) : filteredHistoryEntries.length > 0 ? (
                  filteredHistoryEntries.map((entry) => (
                    <div key={entry.id} className="p-4 bg-white hover:bg-slate-50/80 rounded-2xl border border-slate-200 border-l-4 border-l-[#7A1F2B] shadow-sm hover:shadow-md space-y-3 transition flex flex-col justify-between">
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-slate-900 text-sm">{entry.labour?.name || "Labourer"}</span>
                          <span className="text-xs font-semibold text-slate-500">{formatDate(entry.workDate)}</span>
                        </div>

                        <div className="flex items-center gap-2 flex-wrap text-xs">
                          <span className="px-2 py-0.5 rounded-md bg-white border border-slate-200 font-medium text-slate-700">
                            {entry.labourCategory?.name || entry.category?.name || "Uncategorized"}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded text-[11px] font-bold ${entry.entryMode === "CUSTOM_WORK"
                                ? "bg-amber-100 text-amber-900"
                                : "bg-slate-200 text-slate-800"
                              }`}
                          >
                            {entry.entryMode === "CUSTOM_WORK" ? "Custom Work" : entry.workType === "CUSTOM" ? "Other" : entry.workType.replace("_", " ")}
                          </span>
                        </div>

                        {entry.remarks ? <p className="text-xs text-slate-600 bg-white p-2 rounded-lg border border-slate-100">{entry.remarks}</p> : null}
                      </div>

                      <div className="pt-2 border-t border-slate-200 flex items-center justify-between">
                        <div>
                          <span className="text-[11px] text-slate-500 block">Work Amount</span>
                          <span className="text-base font-bold text-slate-900">{formatCurrency(entry.finalAmount)}</span>
                        </div>

                        {entry.status === "ACTIVE" ? (
                          <button
                            onClick={() => {
                              setReversalTarget(entry);
                              setReversalReason("");
                            }}
                            className="px-3 py-1 text-xs font-medium text-rose-700 bg-rose-50 hover:bg-rose-100 rounded-lg transition"
                          >
                            Reverse
                          </button>
                        ) : (
                          <span className="text-xs font-semibold text-rose-600 bg-rose-50 px-2.5 py-0.5 rounded-full">Reversed</span>
                        )}
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="col-span-full py-8 text-center text-slate-400 text-sm">
                    No work entries found.
                  </div>
                )}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs font-semibold uppercase text-slate-500 bg-slate-50">
                      <th className="py-3 px-4">Date</th>
                      <th className="py-3 px-4">Labourer</th>
                      <th className="py-3 px-4">Category</th>
                      <th className="py-3 px-4">Type</th>
                      <th className="py-3 px-4 text-right">Rate (₹)</th>
                      <th className="py-3 px-4 text-right">Final Amount (₹)</th>
                      <th className="py-3 px-4 text-center">Status</th>
                      <th className="py-3 px-4 text-center">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {historyLoading ? (
                      [...Array(5)].map((_, i) => (
                        <tr key={i} className="animate-pulse">
                          <td colSpan={8} className="py-4 px-4"><div className="h-4 bg-slate-200 rounded"></div></td>
                        </tr>
                      ))
                    ) : filteredHistoryEntries.length > 0 ? (
                      filteredHistoryEntries.map((entry) => (
                        <tr key={entry.id} className="hover:bg-slate-50/80 transition">
                          <td className="py-3 px-4 font-medium text-slate-900">{formatDate(entry.workDate)}</td>
                          <td className="py-3 px-4 font-semibold text-slate-900">{entry.labour?.name || "-"}</td>
                          <td className="py-3 px-4 text-slate-600">{entry.labourCategory?.name || entry.category?.name || "-"}</td>
                          <td className="py-3 px-4">
                            <span
                              className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold ${entry.entryMode === "CUSTOM_WORK"
                                  ? "bg-amber-50 text-amber-800 border border-amber-200"
                                  : "bg-slate-100 text-slate-700"
                                }`}
                            >
                              {entry.entryMode === "CUSTOM_WORK" ? "Custom Work" : entry.workType === "CUSTOM" ? "Other" : entry.workType.replace("_", " ")}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right font-medium text-slate-600">
                            {entry.entryMode === "CUSTOM_WORK" ? "-" : formatCurrency(entry.rate)}
                          </td>
                          <td className="py-3 px-4 text-right font-bold text-slate-900">{formatCurrency(entry.finalAmount)}</td>
                          <td className="py-3 px-4 text-center">
                            <span
                              className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold ${entry.status === "ACTIVE" ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"
                                }`}
                            >
                              {entry.status}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-center">
                            {entry.status === "ACTIVE" ? (
                              <button
                                onClick={() => {
                                  setReversalTarget(entry);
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
                        <td colSpan={8} className="py-8 text-center text-slate-400">
                          No work entries found.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            );
          })()}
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
                  className="px-5 py-2 text-sm font-semibold text-white bg-[#7A1F2B] hover:bg-[#621822] rounded-xl shadow-sm"
                >
                  Create
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {/* Reversal Confirmation Modal */}
      {reversalTarget ? (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white rounded-2xl shadow-xl max-w-sm w-full p-5 sm:p-6 border border-slate-200 animate-in fade-in zoom-in duration-150 overflow-y-auto" style={{ maxHeight: 'calc(100dvh - 1.5rem)' }}>
            <h2 className="text-base font-bold text-slate-900 mb-2">Reverse Work Entry</h2>
            <p className="text-xs text-slate-500 mb-4">
              Reversing will create a non-destructive counter entry in the ledger for {reversalTarget.labour?.name}.
            </p>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Reason for Reversal *</label>
                <input
                  type="text"
                  placeholder="e.g. Data entry error"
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
