"use client";

import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { ArrowLeft, CalendarDays, ChevronDown, ChevronUp, IndianRupee, Package2 } from "lucide-react";
import { usePlants } from "@/modules/auth/hooks";
import { useBricks } from "@/modules/master-data/hooks";
import { useProductions } from "@/modules/production/hooks";
import { productionApi } from "@/modules/production/api";
import { ProductionCorrectionActions } from "@/modules/production/components/ProductionCorrectionActions";
import { EmptyState, ErrorState } from "@/components/feedback";
import { TableSkeleton } from "@/components/ui/loading";
import { getErrorMessage } from "@/utils/error";

const currencyFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 2,
  minimumFractionDigits: 2
});

const numberFormatter = new Intl.NumberFormat("en-IN");

const formatDate = (value: string) =>
  new Date(value).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric"
  });

const formatFilterDate = (value: string) =>
  value
    ? new Date(`${value}T00:00:00`).toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric"
      })
    : "dd-mm-yyyy";

export default function ProductionHistoryPage() {
  const [plantFilter, setPlantFilter] = useState("");
  const [page, setPage] = useState(1);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [brickSizeId, setBrickSizeId] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [recipeId, setRecipeId] = useState("");
  const [machineId, setMachineId] = useState("");
  const [structuredShiftId, setStructuredShiftId] = useState("");
  const [legacyShift, setLegacyShift] = useState("");
  const [supervisorUserId, setSupervisorUserId] = useState("");
  const [statusFilter, setStatusFilter] = useState<"" | "POSTED" | "REVERSED">("");
  const pageSize = 20;
  const fromDateRef = useRef<HTMLInputElement | null>(null);
  const toDateRef = useRef<HTMLInputElement | null>(null);

  const plantsQuery = usePlants();
  const brickSizesQuery = useBricks();
  const activePlants = plantsQuery.data ?? [];
  const historyOptionsQuery = useQuery({
    queryKey: ["production", "history-filter-options", plantFilter],
    queryFn: () => productionApi.getHistoryFilterOptions(plantFilter || undefined),
    enabled: Boolean(plantFilter)
  });
  const historyOptions = historyOptionsQuery.data;
  const fallbackBrickSizes = (brickSizesQuery.data ?? []).filter((brick: any) => brick.status === "ACTIVE");
  const historyBrickSizes = historyOptions?.bricks ?? fallbackBrickSizes;

  const productionsQuery = useProductions({
    plantId: plantFilter || undefined,
    dateFrom: fromDate || undefined,
    dateTo: toDate || undefined,
    brickSizeId: brickSizeId || undefined,
    recipeId: recipeId || undefined,
    machineId: machineId || undefined,
    shiftId: structuredShiftId || undefined,
    legacyShift: legacyShift || undefined,
    supervisorUserId: supervisorUserId || undefined,
    status: statusFilter || undefined,
    hasMaterialOverride:
      typeFilter === "OVERRIDES"
        ? true
        : typeFilter === "AUTOMATIC"
          ? false
          : undefined,
    page,
    pageSize
  });

  const productions = productionsQuery.data ?? [];
  const canGoNext = productions.length === pageSize;

  useEffect(() => {
    if (!activePlants.length) {
      if (plantFilter) setPlantFilter("");
      return;
    }
    if (!plantFilter || !activePlants.some((plant) => plant.id === plantFilter)) {
      setPlantFilter(activePlants[0].id);
    }
  }, [activePlants, plantFilter]);

  const filteredProductions = productions;

  const totals = useMemo(() => {
    const totalQty = filteredProductions.reduce((acc, row) => acc + Number(row.quantityProduced || 0), 0);
    const totalCost = filteredProductions.reduce((acc, row) => acc + Number(row.costSnapshot?.totalMaterialCost || 0), 0);
    return { totalQty, totalCost };
  }, [filteredProductions]);

  const resetFilters = () => {
    setFromDate("");
    setToDate("");
    setBrickSizeId("");
    setTypeFilter("");
    setRecipeId("");
    setMachineId("");
    setStructuredShiftId("");
    setLegacyShift("");
    setSupervisorUserId("");
    setStatusFilter("");
    setExpandedId(null);
    setPage(1);
  };

  const openDatePicker = (input: HTMLInputElement | null) => {
    if (!input) return;
    input.focus();
    if ("showPicker" in input && typeof input.showPicker === "function") {
      input.showPicker();
    }
  };

  return (
    <div className="space-y-6 pb-20 md:pb-6">
      <header className="flex items-center gap-4">
        <Link href="/dashboard/production" className="rounded-xl border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-50">
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <div>
          <h1 className="text-3xl font-semibold text-slate-900">Production History</h1>
          <p className="mt-1 text-sm text-slate-600">Review actual vs calculated consumption, overrides, and cost snapshots.</p>
        </div>
      </header>

      <section className="rounded-2xl border border-slate-200 bg-white p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-[minmax(180px,0.9fr)_minmax(320px,1.35fr)_minmax(180px,0.75fr)_minmax(170px,0.7fr)_110px]">
          <select
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
            value={plantFilter}
            onChange={(e) => {
              setPlantFilter(e.target.value);
              setPage(1);
              setExpandedId(null);
            }}
          >
            {activePlants.map((plant) => (
              <option key={plant.id} value={plant.id}>{plant.name}</option>
            ))}
          </select>

          <div className="grid gap-3 sm:grid-cols-2 xl:min-w-[320px]">
            <label
              className="relative block min-w-0 cursor-pointer rounded-xl border border-slate-300 bg-white px-3 py-2"
              onClick={() => openDatePicker(fromDateRef.current)}
            >
              <span className={`pointer-events-none block truncate pr-10 text-sm ${fromDate ? "text-slate-900" : "text-slate-400"}`}>
                {formatFilterDate(fromDate)}
              </span>
              <input
                ref={fromDateRef}
                type="date"
                value={fromDate}
                onChange={(e) => {
                  setFromDate(e.target.value);
                  setPage(1);
                }}
                className="absolute inset-0 h-full w-full opacity-0"
              />
              <CalendarDays className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            </label>
            <label
              className="relative block min-w-0 cursor-pointer rounded-xl border border-slate-300 bg-white px-3 py-2"
              onClick={() => openDatePicker(toDateRef.current)}
            >
              <span className={`pointer-events-none block truncate pr-10 text-sm ${toDate ? "text-slate-900" : "text-slate-400"}`}>
                {formatFilterDate(toDate)}
              </span>
              <input
                ref={toDateRef}
                type="date"
                value={toDate}
                onChange={(e) => {
                  setToDate(e.target.value);
                  setPage(1);
                }}
                className="absolute inset-0 h-full w-full opacity-0"
              />
              <CalendarDays className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            </label>
          </div>

          <select
            value={brickSizeId}
            onChange={(e) => {
              setBrickSizeId(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
          >
            <option value="">All Brick Sizes</option>
            {historyBrickSizes.map((brick: any) => (
              <option key={brick.id} value={brick.id}>
                {brick.name}{brick.status === "INACTIVE" ? " · inactive" : ""}
              </option>
            ))}
          </select>

          <select
            value={typeFilter}
            onChange={(e) => {
              setTypeFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
          >
            <option value="">All Types</option>
            <option value="AUTOMATIC">Automatic</option>
            <option value="OVERRIDES">Overrides</option>
          </select>

          <button
            type="button"
            onClick={resetFilters}
            className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 sm:w-full xl:w-auto"
          >
            Reset
          </button>
        </div>

        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          <select
            value={recipeId}
            onChange={(e) => {
              setRecipeId(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
          >
            <option value="">All Recipes</option>
            {(historyOptions?.recipes ?? []).map((recipe) => (
              <option key={recipe.id} value={recipe.id}>
                {recipe.name}{!recipe.isActive ? " · inactive" : ""}
              </option>
            ))}
          </select>

          <select
            value={machineId}
            onChange={(e) => {
              setMachineId(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
          >
            <option value="">All Machines</option>
            {(historyOptions?.machines ?? []).map((machine) => (
              <option key={machine.id} value={machine.id}>
                {machine.name}{machine.status === "INACTIVE" ? " · inactive" : ""}
              </option>
            ))}
          </select>

          <select
            value={structuredShiftId}
            onChange={(e) => {
              setStructuredShiftId(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
          >
            <option value="">All Structured Shifts</option>
            {(historyOptions?.shifts ?? []).map((shift) => (
              <option key={shift.id} value={shift.id}>
                {shift.name}{shift.status === "INACTIVE" ? " · inactive" : ""}
              </option>
            ))}
          </select>

          <select
            value={legacyShift}
            onChange={(e) => {
              setLegacyShift(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
          >
            <option value="">All Legacy Shifts</option>
            {(historyOptions?.legacyShifts ?? []).map((shift) => (
              <option key={shift} value={shift}>{shift}</option>
            ))}
          </select>

          <select
            value={supervisorUserId}
            onChange={(e) => {
              setSupervisorUserId(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
          >
            <option value="">All Supervisors</option>
            {(historyOptions?.supervisors ?? []).map((supervisor) => (
              <option key={supervisor.id} value={supervisor.id}>
                {supervisor.fullName}{supervisor.status === "INACTIVE" ? " · inactive" : ""}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as "" | "POSTED" | "REVERSED");
              setPage(1);
            }}
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
          >
            <option value="">All Statuses</option>
            <option value="POSTED">Posted</option>
            <option value="REVERSED">Reversed</option>
          </select>
        </div>

        <div className="mt-4 grid gap-3 md:grid-cols-2">
          <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4">
            <div className="rounded-2xl bg-emerald-50 p-3 text-emerald-700">
              <Package2 className="h-6 w-6" />
            </div>
            <div>
              <p className="text-sm text-slate-600">Visible Production</p>
              <p className="text-2xl font-semibold text-emerald-700">{numberFormatter.format(totals.totalQty)} bricks</p>
            </div>
          </div>
          <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4">
            <div className="rounded-2xl bg-blue-50 p-3 text-blue-700">
              <IndianRupee className="h-6 w-6" />
            </div>
            <div>
              <p className="text-sm text-slate-600">Visible Material Cost</p>
              <p className="text-2xl font-semibold text-blue-700">{currencyFormatter.format(totals.totalCost)}</p>
            </div>
          </div>
        </div>
      </section>

      {productionsQuery.error ? (
        <ErrorState message={getErrorMessage(productionsQuery.error, "Unable to load production history.")} />
      ) : null}

      {productionsQuery.isLoading && !productions.length ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <TableSkeleton columns={7} rows={8} />
        </div>
      ) : filteredProductions.length === 0 ? (
        <EmptyState title="No Production History" description="No production records found for selected filters." />
      ) : (
        <>
          <div className="space-y-3 md:hidden">
            {filteredProductions.map((row) => {
              const hasOverrides = (row.materialConsumptions ?? []).some((mc) => mc.isOverridden);
              const isExpanded = expandedId === row.id;
              const materialNameById = new Map((row.materialConsumptions ?? []).map((mc) => [mc.materialId, mc.material?.name ?? "Material"]));
              const unitCodeById = new Map((row.materialConsumptions ?? []).map((mc) => [mc.materialId, mc.unit?.code ?? mc.unit?.name ?? ""]));

              return (
                <div key={row.id} className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
                  <div className="flex items-start gap-3 p-4">
                    <button
                      type="button"
                      aria-label={isExpanded ? "Hide Details" : "View Details"}
                      className="mt-0.5 shrink-0 rounded-full border border-slate-200 p-2 text-slate-600 hover:bg-slate-50"
                      onClick={() => setExpandedId((current) => (current === row.id ? null : row.id))}
                    >
                      {isExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                    </button>

                    <div className="min-w-0 flex-1 space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-base font-semibold text-slate-900">{formatDate(row.productionDate)}</p>
                          <p className="mt-1 text-sm text-slate-600">{row.brickSize?.name ?? "—"}</p>
                        </div>
                        <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${hasOverrides ? "bg-amber-100 text-amber-800" : "bg-emerald-100 text-emerald-800"}`}>
                          {hasOverrides ? "Overrides" : "Automatic"}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
                          <p className="text-xs text-slate-500">Quantity</p>
                          <p className="mt-1 text-sm font-semibold text-slate-900">{numberFormatter.format(Number(row.quantityProduced || 0))} bricks</p>
                        </div>
                        <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
                          <p className="text-xs text-slate-500">Cost / Brick</p>
                          <p className="mt-1 text-sm font-semibold text-slate-900">{currencyFormatter.format(Number(row.costSnapshot?.costPerBrick ?? 0))}</p>
                        </div>
                        <div className="col-span-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
                          <p className="text-xs text-slate-500">Total Cost</p>
                          <p className="mt-1 text-sm font-semibold text-slate-900">{currencyFormatter.format(Number(row.costSnapshot?.totalMaterialCost ?? 0))}</p>
                        </div>
                      </div>

                      <button
                        type="button"
                        className="inline-flex items-center gap-2 rounded-xl border border-slate-300 px-3 py-1.5 text-sm font-medium text-[#1D4ED8] hover:bg-slate-50"
                        onClick={() => setExpandedId((current) => (current === row.id ? null : row.id))}
                      >
                        {isExpanded ? "Hide Details" : "View Details"}
                        {isExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>

                  {isExpanded ? (
                    <div className="space-y-4 border-t border-slate-100 bg-slate-50/60 p-4">
                      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3">
                        <div>
                          <p className="text-sm font-semibold text-slate-900">
                            {row.status === "REVERSED" ? "Reversed production" : "Posted production"}
                          </p>
                          <p className="mt-1 text-xs text-slate-500">
                            {row.status === "REVERSED"
                              ? row.reversalReason || "Original stock effects have been reversed."
                              : "Reverse only to correct a posted stock-affecting entry."}
                          </p>
                        </div>
                        <ProductionCorrectionActions production={row} onChanged={() => productionsQuery.refetch()} />
                      </div>
                      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
                        <div className="border-b border-slate-200 px-4 py-3">
                          <h3 className="font-semibold text-slate-900">Material Consumption</h3>
                        </div>
                        <div className="divide-y divide-slate-100">
                          {(row.materialConsumptions ?? []).map((mc) => (
                            <div key={mc.id} className="grid grid-cols-2 gap-2 px-4 py-3 text-sm">
                              <div className="col-span-2 font-medium text-slate-900">{mc.material?.name ?? "—"}</div>
                              <div>
                                <p className="text-xs text-slate-500">Calculated</p>
                                <p className="mt-1 text-slate-700">{mc.calculatedQuantity ?? "—"}</p>
                              </div>
                              <div>
                                <p className="text-xs text-slate-500">Final</p>
                                <p className="mt-1 text-slate-700">{mc.quantityConsumed ?? "—"}</p>
                              </div>
                              <div className="col-span-2">
                                <p className="text-xs text-slate-500">Unit</p>
                                <p className="mt-1 text-slate-700">{mc.unit?.code ?? mc.unit?.name ?? "—"}</p>
                              </div>
                            </div>
                          ))}
                        </div>
                      </section>

                      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
                        <div className="border-b border-slate-200 px-4 py-3">
                          <h3 className="font-semibold text-slate-900">Cost Breakdown</h3>
                        </div>
                        <div className="divide-y divide-slate-100">
                          {(row.costSnapshot?.materialBreakdown ?? []).map((line) => {
                            const unitCode = unitCodeById.get(line.materialId) ?? "";
                            return (
                              <div key={`${row.id}-${line.materialId}`} className="grid grid-cols-2 gap-2 px-4 py-3 text-sm">
                                <div className="col-span-2 font-medium text-slate-900">{materialNameById.get(line.materialId) ?? "Material"}</div>
                                <div>
                                  <p className="text-xs text-slate-500">Quantity</p>
                                  <p className="mt-1 text-slate-700">{line.quantityConsumed}{unitCode ? ` ${unitCode}` : ""}</p>
                                </div>
                                <div>
                                  <p className="text-xs text-slate-500">Rate</p>
                                  <p className="mt-1 text-slate-700">{currencyFormatter.format(Number(line.unitRate || 0))}{unitCode ? ` / ${unitCode}` : ""}</p>
                                </div>
                                <div className="col-span-2">
                                  <p className="text-xs text-slate-500">Amount</p>
                                  <p className="mt-1 font-semibold text-slate-900">{currencyFormatter.format(Number(line.lineCost || 0))}</p>
                                </div>
                              </div>
                            );
                          })}
                          <div className="px-4 py-3">
                            <p className="text-xs text-slate-500">Total Material Cost</p>
                            <p className="mt-1 text-sm font-semibold text-slate-900">{currencyFormatter.format(Number(row.costSnapshot?.totalMaterialCost ?? 0))}</p>
                          </div>
                        </div>
                      </section>
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>

          <div className="hidden overflow-hidden rounded-2xl border border-slate-200 bg-white md:block">
            <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-left text-slate-700">
                <tr>
                  <th className="w-14 px-4 py-3"></th>
                  <th className="px-4 py-3 font-semibold">Date</th>
                  <th className="px-4 py-3 font-semibold">Brick Size</th>
                  <th className="px-4 py-3 font-semibold">Quantity</th>
                  <th className="px-4 py-3 font-semibold">Type</th>
                  <th className="px-4 py-3 font-semibold">Cost / Brick</th>
                  <th className="px-4 py-3 font-semibold">Total Cost</th>
                  <th className="px-4 py-3 font-semibold">Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredProductions.map((row) => {
                  const hasOverrides = (row.materialConsumptions ?? []).some((mc) => mc.isOverridden);
                  const isExpanded = expandedId === row.id;
                  const materialNameById = new Map((row.materialConsumptions ?? []).map((mc) => [mc.materialId, mc.material?.name ?? "Material"]));
                  const unitCodeById = new Map((row.materialConsumptions ?? []).map((mc) => [mc.materialId, mc.unit?.code ?? mc.unit?.name ?? ""]));

                  return (
                    <Fragment key={row.id}>
                      <tr key={row.id} className="border-b border-slate-100 align-top">
                        <td className="px-4 py-3">
                          <button
                            type="button"
                            aria-label={isExpanded ? "Hide Details" : "View Details"}
                            className="rounded-full border border-slate-200 p-2 text-slate-600 hover:bg-slate-50"
                            onClick={() => setExpandedId((current) => (current === row.id ? null : row.id))}
                          >
                            {isExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                          </button>
                        </td>
                        <td className="px-4 py-3 font-medium text-slate-900">{formatDate(row.productionDate)}</td>
                        <td className="px-4 py-3 text-slate-700">{row.brickSize?.name ?? "—"}</td>
                        <td className="px-4 py-3 text-slate-700">{numberFormatter.format(Number(row.quantityProduced || 0))} bricks</td>
                        <td className="px-4 py-3">
                          <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${hasOverrides ? "bg-amber-100 text-amber-800" : "bg-emerald-100 text-emerald-800"}`}>
                            {hasOverrides ? "Overrides" : "Automatic"}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-slate-700">{currencyFormatter.format(Number(row.costSnapshot?.costPerBrick ?? 0))}</td>
                        <td className="px-4 py-3 text-slate-900">{currencyFormatter.format(Number(row.costSnapshot?.totalMaterialCost ?? 0))}</td>
                        <td className="px-4 py-3">
                          <button
                            type="button"
                            className="inline-flex items-center gap-2 rounded-xl border border-slate-300 px-3 py-1.5 text-sm font-medium text-[#1D4ED8] hover:bg-slate-50"
                            onClick={() => setExpandedId((current) => (current === row.id ? null : row.id))}
                          >
                            {isExpanded ? "Hide Details" : "View Details"}
                            {isExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                          </button>
                        </td>
                      </tr>
                      {isExpanded ? (
                        <tr className="border-b border-slate-100 bg-slate-50/60">
                          <td colSpan={8} className="p-4">
                            <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3">
                              <div>
                                <p className="text-sm font-semibold text-slate-900">
                                  {row.status === "REVERSED" ? "Reversed production" : "Posted production"}
                                </p>
                                <p className="mt-1 text-xs text-slate-500">
                                  {row.status === "REVERSED"
                                    ? row.reversalReason || "Original stock effects have been reversed."
                                    : "Reverse only to correct a posted stock-affecting entry."}
                                </p>
                              </div>
                              <ProductionCorrectionActions production={row} onChanged={() => productionsQuery.refetch()} />
                            </div>
                            <div className="grid gap-4 xl:grid-cols-2">
                              <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
                                <div className="border-b border-slate-200 px-4 py-3">
                                  <h3 className="font-semibold text-slate-900">Material Consumption</h3>
                                </div>
                                <div className="overflow-x-auto">
                                  <table className="min-w-full text-sm">
                                    <thead className="bg-slate-50 text-left text-slate-700">
                                      <tr>
                                        <th className="px-4 py-3 font-semibold">Material</th>
                                        <th className="px-4 py-3 font-semibold">Calculated</th>
                                        <th className="px-4 py-3 font-semibold">Final</th>
                                        <th className="px-4 py-3 font-semibold">Unit</th>
                                      </tr>
                                    </thead>
                                    <tbody>
                                      {(row.materialConsumptions ?? []).map((mc) => (
                                        <tr key={mc.id} className="border-t border-slate-100">
                                          <td className="px-4 py-3 font-medium text-slate-900">{mc.material?.name ?? "—"}</td>
                                          <td className="px-4 py-3 text-slate-700">{mc.calculatedQuantity ?? "—"}</td>
                                          <td className="px-4 py-3 text-slate-700">{mc.quantityConsumed ?? "—"}</td>
                                          <td className="px-4 py-3 text-slate-700">{mc.unit?.code ?? mc.unit?.name ?? "—"}</td>
                                        </tr>
                                      ))}
                                    </tbody>
                                  </table>
                                </div>
                              </section>

                              <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
                                <div className="border-b border-slate-200 px-4 py-3">
                                  <h3 className="font-semibold text-slate-900">Cost Breakdown</h3>
                                </div>
                                <div className="overflow-x-auto">
                                  <table className="min-w-full text-sm">
                                    <thead className="bg-slate-50 text-left text-slate-700">
                                      <tr>
                                        <th className="px-4 py-3 font-semibold">Material</th>
                                        <th className="px-4 py-3 font-semibold">Quantity</th>
                                        <th className="px-4 py-3 font-semibold">Rate</th>
                                        <th className="px-4 py-3 font-semibold">Amount</th>
                                      </tr>
                                    </thead>
                                    <tbody>
                                      {(row.costSnapshot?.materialBreakdown ?? []).map((line) => {
                                        const unitCode = unitCodeById.get(line.materialId) ?? "";
                                        return (
                                          <tr key={`${row.id}-${line.materialId}`} className="border-t border-slate-100">
                                            <td className="px-4 py-3 font-medium text-slate-900">{materialNameById.get(line.materialId) ?? "Material"}</td>
                                            <td className="px-4 py-3 text-slate-700">
                                              {line.quantityConsumed}{unitCode ? ` ${unitCode}` : ""}
                                            </td>
                                            <td className="px-4 py-3 text-slate-700">
                                              {currencyFormatter.format(Number(line.unitRate || 0))}{unitCode ? ` / ${unitCode}` : ""}
                                            </td>
                                            <td className="px-4 py-3 text-slate-900">{currencyFormatter.format(Number(line.lineCost || 0))}</td>
                                          </tr>
                                        );
                                      })}
                                      <tr className="border-t border-slate-200 bg-slate-50 font-semibold text-slate-900">
                                        <td className="px-4 py-3" colSpan={3}>Total Material Cost</td>
                                        <td className="px-4 py-3">{currencyFormatter.format(Number(row.costSnapshot?.totalMaterialCost ?? 0))}</td>
                                      </tr>
                                    </tbody>
                                  </table>
                                </div>
                              </section>
                            </div>
                          </td>
                        </tr>
                      ) : null}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
          </div>
        </>
      )}

      {filteredProductions.length > 0 ? (
        <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-slate-600">Page {page}</p>
          <div className="flex gap-2">
            <button
              disabled={page === 1}
              onClick={() => setPage((current) => current - 1)}
              className="rounded-xl border border-slate-300 px-3 py-1.5 text-sm disabled:opacity-50"
            >
              Previous
            </button>
            <button
              disabled={!canGoNext}
              onClick={() => setPage((current) => current + 1)}
              className="rounded-xl border border-slate-300 px-3 py-1.5 text-sm disabled:opacity-50"
            >
              Next
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
