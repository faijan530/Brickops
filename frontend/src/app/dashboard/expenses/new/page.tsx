"use client";

import { FormEvent, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ButtonLoader } from "@/components/ui/loading";
import { usePlants } from "@/modules/auth/hooks";
import { useCreateExpense } from "@/modules/expense/hooks";
import { useExpenseStore } from "@/modules/expense/store";
import { useExpenseCategories } from "@/modules/master-data/hooks";
import { useMasterCacheStore } from "@/modules/master-data/store";
import { useAuthStore } from "@/store/auth.store";

export default function NewExpensePage() {
  const router = useRouter();
  const activePlantId = useAuthStore((s) => s.activePlantId);
  const plantsQuery = usePlants();
  const categoriesQuery = useExpenseCategories();
  const masterSnapshot = useMasterCacheStore((s) => s.snapshot);
  const createExpense = useCreateExpense();
  const enqueueCreate = useExpenseStore((s) => s.enqueueCreate);

  const [plantId, setPlantId] = useState(activePlantId ?? "");
  const [categoryId, setCategoryId] = useState("");
  const [amount, setAmount] = useState("");
  const [expenseDate, setExpenseDate] = useState(new Date().toISOString().slice(0, 16));
  const [paymentMethod, setPaymentMethod] = useState<"" | "CASH" | "UPI" | "BANK_TRANSFER" | "CHEQUE">("");
  const [paymentNotes, setPaymentNotes] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);

  const categories = categoriesQuery.data ?? masterSnapshot?.expenseCategories ?? [];
  const plants = plantsQuery.data ?? [];

  const isFutureDate = useMemo(() => new Date(expenseDate).getTime() > Date.now(), [expenseDate]);

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);

    if (!plantId || !categoryId) return setError("Plant and expense category are required.");
    if (!amount || Number(amount) <= 0) return setError("Amount must be greater than zero.");
    if (isFutureDate) return setError("Expense date cannot be in the future.");

    const payload = {
      plantId,
      categoryId,
      amount: Number(amount),
      expenseDate: new Date(expenseDate).toISOString(),
      paymentMethod: paymentMethod || undefined,
      paymentTimestamp: paymentMethod ? new Date(expenseDate).toISOString() : undefined,
      paymentNotes: paymentNotes || undefined,
      notes: notes || undefined
    };

    try {
      if (typeof navigator !== "undefined" && !navigator.onLine) {
        enqueueCreate(payload);
        router.push("/dashboard/expenses");
        return;
      }

      const created = await createExpense.mutateAsync({ ...payload, idempotencyKey: crypto.randomUUID() });
      router.push(`/dashboard/expenses/${created.id}`);
    } catch (submitError: any) {
      setError(submitError?.userMessage ?? submitError?.message ?? "Unable to save expense.");
    }
  };

  return (
    <div className="space-y-5 pb-16">
      <div>
        <h1 className="text-3xl font-semibold text-slate-900">New Expense</h1>
        <p className="mt-1 text-sm text-slate-600">Quick field entry designed for shared devices, unstable connectivity, and minimal typing.</p>
      </div>

      <form onSubmit={onSubmit} className="space-y-4 rounded-3xl border border-slate-200 bg-white p-4 shadow-sm">
        {error ? <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</div> : null}

        <div className="grid gap-3 md:grid-cols-2">
          <label className="space-y-1 text-sm">
            <span>Plant</span>
            <select className="w-full rounded-xl border border-slate-300 px-3 py-3" required value={plantId} onChange={(e) => setPlantId(e.target.value)}>
              <option value="">Select plant</option>
              {plants.map((plant) => (
                <option key={plant.id} value={plant.id}>
                  {plant.name}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1 text-sm">
            <span>Expense Category</span>
            <select className="w-full rounded-xl border border-slate-300 px-3 py-3" required value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
              <option value="">Select category</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1 text-sm">
            <span>Amount</span>
            <input className="w-full rounded-xl border border-slate-300 px-3 py-3" inputMode="decimal" placeholder="0.00" value={amount} onChange={(e) => setAmount(e.target.value)} />
          </label>

          <label className="space-y-1 text-sm">
            <span>Expense Date</span>
            <input className="w-full rounded-xl border border-slate-300 px-3 py-3" type="datetime-local" required value={expenseDate} onChange={(e) => setExpenseDate(e.target.value)} />
          </label>

          <label className="space-y-1 text-sm">
            <span>Payment Method</span>
            <select className="w-full rounded-xl border border-slate-300 px-3 py-3" value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value as "" | "CASH" | "UPI" | "BANK_TRANSFER" | "CHEQUE")}>
              <option value="">Not specified</option>
              <option value="CASH">Cash</option>
              <option value="UPI">UPI</option>
              <option value="BANK_TRANSFER">Bank Transfer</option>
              <option value="CHEQUE">Cheque</option>
            </select>
          </label>

          <label className="space-y-1 text-sm md:col-span-2">
            <span>Payment Notes</span>
            <textarea className="w-full rounded-xl border border-slate-300 px-3 py-3" rows={2} value={paymentNotes} onChange={(e) => setPaymentNotes(e.target.value)} placeholder="UPI ref / cheque no / cash remarks" />
          </label>

          <label className="space-y-1 text-sm md:col-span-2">
            <span>Notes</span>
            <textarea className="w-full rounded-xl border border-slate-300 px-3 py-3" rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Operational details" />
          </label>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">
          <p className="font-medium text-slate-900">Entry Preview</p>
          <p className="mt-2">Plant: {plants.find((plant) => plant.id === plantId)?.name ?? "Not selected"}</p>
          <p>Category: {categories.find((category) => category.id === categoryId)?.name ?? "Not selected"}</p>
          <p>Amount: Rs. {Number(amount || 0).toLocaleString()}</p>
          <p>Mode: {paymentMethod || "Unspecified"}</p>
        </div>

        <div className="flex justify-end gap-2">
          <button type="button" className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700" onClick={() => router.push("/dashboard/expenses")}>
            Cancel
          </button>
          <ButtonLoader className="rounded-xl bg-[#C2410C] px-4 py-2 text-sm font-medium text-white" type="submit" isLoading={createExpense.isPending} loadingText="Saving expense...">
            Save Expense
          </ButtonLoader>
        </div>
      </form>
    </div>
  );
}
