"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import { LayoutGrid, Table as TableIcon } from "lucide-react";
import { usePlants } from "@/modules/auth/hooks";
import {
  useCashiers,
  useCreateCashier,
  useUpdateCashier,
  useEligibleUsers
} from "@/modules/cashier/hooks";
import { EmptyState } from "@/components/dashboard/widgets/EmptyState";
import { ErrorState, RetryState } from "@/components/feedback";
import { ButtonLoader, TableSkeleton } from "@/components/ui/loading";
import { errorMapper } from "@/utils/error";
import { useDashboardLayoutContext } from "@/components/dashboard/layout";

export default function CashiersPage() {
  const { roleName } = useDashboardLayoutContext();
  const [plantFilter, setPlantFilter] = useState<string>("");
  const [openForm, setOpenForm] = useState(false);
  const [viewMode, setViewMode] = useState<"CARD" | "TABLE">("TABLE");

  useEffect(() => {
    if (typeof window !== "undefined" && window.innerWidth < 768) {
      setViewMode("CARD");
    }
  }, []);

  const [form, setForm] = useState({
    userId: "",
    plantId: "",
    openingBalance: "0",
    isActive: true
  });
  const [formError, setFormError] = useState<string | null>(null);

  const { data: plants } = usePlants();
  const { data: eligibleUsers } = useEligibleUsers(form.plantId || undefined);
  const { data: cashiers, isLoading, error, refetch } = useCashiers(
    plantFilter ? { plantId: plantFilter } : undefined
  );

  const createCashierMutation = useCreateCashier();
  const updateCashierMutation = useUpdateCashier();

  const handleToggleActive = async (id: string, currentStatus: boolean) => {
    try {
      await updateCashierMutation.mutateAsync({
        id,
        payload: { isActive: !currentStatus }
      });
    } catch (err) {
      alert(errorMapper(err).userMessage || "Failed to update cashier status");
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!form.userId) {
      setFormError("Please select a user");
      return;
    }
    if (!form.plantId) {
      setFormError("Please select a plant");
      return;
    }

    const openingBalanceNum = Number(form.openingBalance);
    if (Number.isNaN(openingBalanceNum) || openingBalanceNum < 0) {
      setFormError("Opening balance must be 0 or a positive number");
      return;
    }

    try {
      await createCashierMutation.mutateAsync({
        userId: form.userId,
        plantId: form.plantId,
        openingBalance: openingBalanceNum,
        isActive: form.isActive
      });
      setForm({ userId: "", plantId: "", openingBalance: "0", isActive: true });
      setOpenForm(false);
    } catch (err) {
      const mapped = errorMapper(err);
      if (mapped.code === "CASHIER_DUPLICATE") {
        setFormError("A cashier record already exists for this user at the selected plant.");
        return;
      }
      setFormError(mapped.userMessage || "Failed to create cashier");
    }
  };

  if (isLoading) {
    return <TableSkeleton rows={5} columns={6} />;
  }

  if (error) {
    return (
      <RetryState
        message="Unable to load cashiers at this moment."
        onRetry={() => void refetch()}
      />
    );
  }

  const activePlants = plants ?? [];
  const list = cashiers ?? [];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-1">
          <h2 className="text-3xl font-semibold tracking-tight text-[#0F172A] md:text-4xl">
            Cashier Accounts
          </h2>
          <p className="text-sm text-slate-600">
            Manage cashiers, assign them to plants, set opening balances, and track ledgers.
          </p>
        </div>
        <button
          className="onboard-btn-primary px-5"
          onClick={() => {
            setOpenForm(true);
            setFormError(null);
          }}
          type="button"
        >
          + Add Cashier
        </button>
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white p-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
        <div className="flex max-w-xs flex-col gap-1.5 w-full sm:w-auto">
          <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
            Filter by Plant
          </span>
          <select
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#7A1F2B]/20"
            value={plantFilter}
            onChange={(e) => setPlantFilter(e.target.value)}
          >
            <option value="">All Plants</option>
            {activePlants.map((plant) => (
              <option key={plant.id} value={plant.id}>
                {plant.name}
              </option>
            ))}
          </select>
        </div>

        {/* Cards vs Table Segmented Toggle */}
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
      </section>

      {list.length === 0 ? (
        <div className="flex flex-col items-center gap-3">
          <EmptyState
            title="No cashiers found"
            description="Get started by linking an existing user as a cashier for a plant."
          />
        </div>
      ) : viewMode === "CARD" ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {list.map((row) => (
            <div key={row.id} className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 shadow-sm space-y-3.5 hover:shadow-md transition">
              {/* Header */}
              <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
                <div>
                  <h3 className="font-bold text-slate-900 text-base">{row.user.fullName}</h3>
                  <p className="text-xs font-medium text-slate-500 mt-0.5">{row.plant.name}</p>
                </div>
                <button
                  type="button"
                  onClick={() => handleToggleActive(row.id, row.isActive)}
                  className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                    row.isActive
                      ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                      : "bg-slate-100 text-slate-600 border border-slate-200"
                  }`}
                >
                  {row.isActive ? "Active" : "Inactive"}
                </button>
              </div>

              {/* Financial Metrics Grid */}
              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                  <span className="text-slate-500 text-[11px] block font-medium">Opening Balance</span>
                  <span className="font-mono text-slate-800 font-semibold mt-0.5 block">{formatMoney(row.openingBalance)}</span>
                </div>
                <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                  <span className="text-slate-500 text-[11px] block font-medium">Current Balance</span>
                  <span className="font-mono text-slate-900 font-bold mt-0.5 block">{formatMoney(row.currentBalance)}</span>
                </div>
                <div className="bg-emerald-50/50 p-2.5 rounded-xl border border-emerald-100">
                  <span className="text-emerald-700 text-[11px] block font-medium">Total Credit</span>
                  <span className="font-mono text-emerald-700 font-bold mt-0.5 block">{formatMoney(row.totalCredit)}</span>
                </div>
                <div className="bg-rose-50/50 p-2.5 rounded-xl border border-rose-100">
                  <span className="text-rose-700 text-[11px] block font-medium">Total Debit</span>
                  <span className="font-mono text-rose-700 font-bold mt-0.5 block">{formatMoney(row.totalDebit)}</span>
                </div>
              </div>

              {/* Card Footer Link */}
              <div className="pt-2 border-t border-slate-100 flex items-center justify-end">
                <Link
                  href={`/dashboard/cashiers/${row.id}`}
                  className="inline-flex items-center gap-1 text-xs font-bold text-[#7A1F2B] hover:text-[#5F1620] hover:underline"
                >
                  <span>View Account</span>
                  <span aria-hidden="true">&rarr;</span>
                </Link>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm text-slate-600">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-700">
                <tr>
                  <th className="px-6 py-4">Cashier Name</th>
                  <th className="px-6 py-4">Plant</th>
                  <th className="px-6 py-4 text-right">Opening Balance</th>
                  <th className="px-6 py-4 text-right">Total Credit</th>
                  <th className="px-6 py-4 text-right">Total Debit</th>
                  <th className="px-6 py-4 text-right">Current Balance</th>
                  <th className="px-6 py-4 text-center">Status</th>
                  <th className="px-6 py-4 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {list.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50/55 transition">
                    <td className="px-6 py-4 font-medium text-slate-900">
                      {row.user.fullName}
                    </td>
                    <td className="px-6 py-4">{row.plant.name}</td>
                    <td className="px-6 py-4 text-right font-mono">
                      {formatMoney(row.openingBalance)}
                    </td>
                    <td className="px-6 py-4 text-right font-mono text-emerald-700 font-semibold">
                      {formatMoney(row.totalCredit)}
                    </td>
                    <td className="px-6 py-4 text-right font-mono text-rose-700 font-semibold">
                      {formatMoney(row.totalDebit)}
                    </td>
                    <td className="px-6 py-4 text-right font-mono font-bold text-slate-900">
                      {formatMoney(row.currentBalance)}
                    </td>
                    <td className="px-6 py-4 text-center">
                      <button
                        type="button"
                        onClick={() => handleToggleActive(row.id, row.isActive)}
                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          row.isActive
                            ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                            : "bg-slate-100 text-slate-600 border border-slate-200"
                        }`}
                      >
                        {row.isActive ? "Active" : "Inactive"}
                      </button>
                    </td>
                    <td className="px-6 py-4 text-center">
                      <Link
                        href={`/dashboard/cashiers/${row.id}`}
                        className="text-xs font-semibold text-[#7A1F2B] hover:text-[#5F1620] hover:underline"
                      >
                        View Account
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add Cashier Drawer / Dialog */}
      {openForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-end bg-black/40 backdrop-blur-sm p-4">
          <div className="h-full w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl flex flex-col">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <h3 className="text-lg font-semibold text-slate-900">Add Cashier</h3>
              <button
                type="button"
                onClick={() => setOpenForm(false)}
                className="text-slate-400 hover:text-slate-600 font-bold"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-4 flex-1 space-y-4 overflow-y-auto pr-1">
              {formError && (
                <div className="rounded-lg bg-rose-50 border border-rose-200 p-3 text-sm text-rose-700">
                  {formError}
                </div>
              )}

              <div className="space-y-1">
                <label className="text-sm font-medium text-slate-700">Select User</label>
                {form.plantId && (!eligibleUsers || eligibleUsers.length === 0) ? (
                  <div className="text-xs text-rose-700 bg-rose-50 border border-rose-100 rounded-lg p-2.5">
                    No eligible staff found for this plant.{" "}
                    {roleName === "Owner" && (
                      <Link href="/dashboard/staff" className="underline font-semibold hover:text-rose-900">
                        Add staff first.
                      </Link>
                    )}
                  </div>
                ) : (
                  <select
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    value={form.userId}
                    onChange={(e) => setForm({ ...form, userId: e.target.value })}
                  >
                    <option value="">-- Choose User --</option>
                    {(eligibleUsers ?? []).map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.fullName} — {u.roleName} — {u.plants.join(", ")}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div className="space-y-1">
                <label className="text-sm font-medium text-slate-700">Select Plant</label>
                <select
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  value={form.plantId}
                  onChange={(e) => setForm({ ...form, plantId: e.target.value })}
                >
                  <option value="">-- Choose Plant --</option>
                  {activePlants.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-sm font-medium text-slate-700">Opening Balance</label>
                <input
                  type="number"
                  step="0.01"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
                  placeholder="0.00"
                  value={form.openingBalance}
                  onChange={(e) => setForm({ ...form, openingBalance: e.target.value })}
                />
              </div>

              <div className="flex items-center gap-2 pt-2">
                <input
                  type="checkbox"
                  id="isActive"
                  className="rounded border-slate-300"
                  checked={form.isActive}
                  onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                />
                <label htmlFor="isActive" className="text-sm text-slate-700">
                  Mark cashier as Active
                </label>
              </div>

              <div className="flex gap-3 border-t border-slate-100 pt-5 mt-auto">
                <button
                  type="button"
                  onClick={() => setOpenForm(false)}
                  className="flex-1 rounded-lg border border-slate-300 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-55"
                >
                  Cancel
                </button>
                <ButtonLoader
                  type="submit"
                  isLoading={createCashierMutation.isPending}
                  loadingText="Saving..."
                  className="flex-1 rounded-lg bg-[#7A1F2B] py-2.5 text-sm font-semibold text-white hover:bg-[#6A1A25] flex justify-center items-center"
                >
                  Save Cashier
                </ButtonLoader>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

function formatMoney(amount: string | number) {
  const numeric = typeof amount === "string" ? parseFloat(amount) : amount;
  if (Number.isNaN(numeric)) return "₹0.00";
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR"
  }).format(numeric);
}
