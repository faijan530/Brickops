"use client";

import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown } from "lucide-react";
import { ButtonLoader, InlineLoader } from "@/components/ui/loading";
import { PageBackLink } from "@/components/dashboard/navigation/PageBackLink";
import { usePlants } from "@/modules/auth/hooks";
import { useCreateExpense } from "@/modules/expense/hooks";
import { useExpenseStore } from "@/modules/expense/store";
import { useCreateExpenseCategory, useExpenseCategories } from "@/modules/master-data/hooks";
import { useMasterCacheStore } from "@/modules/master-data/store";
import { useAuthStore } from "@/store/auth.store";
import { useCashiers } from "@/modules/cashier/hooks";

type PaymentMethod = "" | "CASH" | "UPI" | "BANK_TRANSFER" | "CHEQUE";

type FieldErrors = Partial<Record<"plantId" | "categoryId" | "amount" | "expenseDate" | "paymentMethod" | "paymentNotes" | "notes" | "categoryName" | "form", string>>;

type SelectOption = {
  label: string;
  value: string;
};

const currencyFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2
});

const formatPaymentMethod = (value: PaymentMethod) => {
  if (!value) return "Not selected";
  return value
    .toLowerCase()
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
};

const getLocalDateValue = (value = new Date()) => {
  const offset = value.getTimezoneOffset() * 60_000;
  return new Date(value.getTime() - offset).toISOString().slice(0, 10);
};

const toUtcStartOfDayIso = (value: string) => new Date(`${value}T00:00:00.000Z`).toISOString();

const todayDate = getLocalDateValue();

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return <p className="text-sm text-rose-600">{message}</p>;
}

export default function NewExpensePage() {
  const router = useRouter();
  const activePlantId = useAuthStore((s) => s.activePlantId);
  const plantsQuery = usePlants();
  const categoriesQuery = useExpenseCategories();
  const createExpenseCategory = useCreateExpenseCategory();
  const masterSnapshot = useMasterCacheStore((s) => s.snapshot);
  const createExpense = useCreateExpense();
  const enqueueCreate = useExpenseStore((s) => s.enqueueCreate);

  const [plantId, setPlantId] = useState(activePlantId ?? "");
  const [categoryId, setCategoryId] = useState("");
  const [amount, setAmount] = useState("");
  const [expenseDate, setExpenseDate] = useState(todayDate);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("");
  const [paymentNotes, setPaymentNotes] = useState("");
  const [notes, setNotes] = useState("");
  const [cashierId, setCashierId] = useState("");
  const [showNewCategory, setShowNewCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [newCategoryDescription, setNewCategoryDescription] = useState("");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const { data: cashiersList } = useCashiers(plantId ? { plantId } : undefined);
  const activeCashiers = useMemo(() => {
    return (cashiersList ?? []).filter((c) => c.isActive);
  }, [cashiersList]);

  const categories = categoriesQuery.data ?? masterSnapshot?.expenseCategories ?? [];
  const plants = plantsQuery.data ?? [];
  const plantOptions = useMemo<SelectOption[]>(
    () => [{ value: "", label: "Select plant" }, ...plants.map((plant) => ({ value: plant.id, label: plant.name }))],
    [plants]
  );
  const categoryOptions = useMemo<SelectOption[]>(
    () => [{ value: "", label: "Select category" }, ...categories.map((category) => ({ value: category.id, label: category.name }))],
    [categories]
  );
  const paymentMethodOptions = useMemo<SelectOption[]>(
    () => [
      { value: "", label: "Select payment method" },
      { value: "CASH", label: "Cash" },
      { value: "UPI", label: "UPI" },
      { value: "BANK_TRANSFER", label: "Bank Transfer" },
      { value: "CHEQUE", label: "Cheque" }
    ],
    []
  );

  useEffect(() => {
    if (plantId || !plants.length) return;
    const nextPlantId =
      (activePlantId && plants.some((plant) => plant.id === activePlantId) ? activePlantId : undefined) ??
      plants.find((plant) => plant.isDefault)?.id ??
      plants[0]?.id ??
      "";
    if (nextPlantId) {
      setPlantId(nextPlantId);
    }
  }, [activePlantId, plantId, plants]);

  const selectedPlantName = useMemo(() => plants.find((plant) => plant.id === plantId)?.name ?? "Not selected", [plantId, plants]);
  const selectedCategoryName = useMemo(() => categories.find((category) => category.id === categoryId)?.name ?? "Not selected", [categories, categoryId]);
  const selectedCashierName = useMemo(() => activeCashiers.find((c) => c.id === cashierId)?.user?.fullName ?? "None / General Account", [activeCashiers, cashierId]);
  const formattedAmount = useMemo(() => currencyFormatter.format(Number(amount || 0)), [amount]);
  const isFutureDate = useMemo(() => {
    if (!expenseDate) return false;
    return expenseDate > getLocalDateValue();
  }, [expenseDate]);

  const clearFieldError = (field: keyof FieldErrors) => {
    setFieldErrors((current) => ({ ...current, [field]: undefined, form: field === "form" ? undefined : current.form }));
  };

  const handleCreateCategory = async () => {
    setFieldErrors((current) => ({ ...current, categoryName: undefined, form: undefined }));
    if (!newCategoryName.trim()) {
      setFieldErrors((current) => ({ ...current, categoryName: "Category name is required." }));
      return;
    }

    try {
      const created = await createExpenseCategory.mutateAsync({
        name: newCategoryName.trim(),
        description: newCategoryDescription.trim() || undefined
      });
      setCategoryId(created.id);
      setNewCategoryName("");
      setNewCategoryDescription("");
      setShowNewCategory(false);
    } catch (submitError: any) {
      setFieldErrors((current) => ({
        ...current,
        categoryName: submitError?.userMessage ?? submitError?.message ?? "Unable to create category."
      }));
    }
  };

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (createExpense.isPending) return;

    const nextErrors: FieldErrors = {};

    if (!plantId) nextErrors.plantId = "Plant is required.";
    if (!categoryId) nextErrors.categoryId = "Expense category is required.";
    if (!amount || Number(amount) <= 0) nextErrors.amount = "Amount must be greater than zero.";
    if (!expenseDate) nextErrors.expenseDate = "Expense date is required.";
    if (isFutureDate) nextErrors.expenseDate = "Expense date cannot be in the future.";

    if (Object.keys(nextErrors).length) {
      setFieldErrors(nextErrors);
      return;
    }

    setFieldErrors({});
    setSuccessMessage(null);

    const payload = {
      plantId,
      categoryId,
      amount: Number(amount),
      expenseDate: toUtcStartOfDayIso(expenseDate),
      paymentMethod: paymentMethod || undefined,
      paymentTimestamp: paymentMethod ? toUtcStartOfDayIso(expenseDate) : undefined,
      paymentNotes: paymentNotes || undefined,
      notes: notes || undefined,
      cashierId: cashierId || undefined
    };

    try {
      if (typeof navigator !== "undefined" && !navigator.onLine) {
        enqueueCreate(payload);
        setSuccessMessage("Expense queued successfully. Redirecting to expenses...");
        window.setTimeout(() => router.push("/dashboard/expenses"), 700);
        return;
      }

      await createExpense.mutateAsync({ ...payload, idempotencyKey: crypto.randomUUID() });
      setSuccessMessage("Expense saved successfully. Redirecting to expenses...");
      window.setTimeout(() => router.push("/dashboard/expenses"), 700);
    } catch (submitError: any) {
      const apiField = submitError?.field as keyof FieldErrors | undefined;
      const apiMessage = submitError?.userMessage ?? submitError?.message ?? "Unable to save expense.";
      if (apiField) {
        setFieldErrors({ [apiField]: apiMessage });
      } else {
        setFieldErrors({ form: apiMessage });
      }
    }
  };

  return (
    <div className="space-y-5 pb-16">
      <PageBackLink href="/dashboard/expenses" label="Back to Expenses" />

      <div className="space-y-1">
        <h1 className="text-3xl font-semibold text-slate-900">New Expense</h1>
        <p className="text-sm text-slate-600">Record a new expense for your plant operations.</p>
      </div>

      <form onSubmit={onSubmit} className="space-y-5 rounded-3xl border border-slate-200 bg-white p-4 shadow-sm md:p-5">
        {fieldErrors.form ? <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{fieldErrors.form}</div> : null}
        {successMessage ? <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{successMessage}</div> : null}

        <div className="grid gap-4 xl:grid-cols-[1.2fr,1fr]">
          <div className="grid min-w-0 gap-4">
            <div className="grid gap-4 md:grid-cols-2">
              <label className="min-w-0 space-y-1 text-sm">
                <span className="font-medium text-slate-800">Plant</span>
                <div className="md:hidden">
                  <MobileSelect
                    value={plantId}
                    options={plantOptions}
                    required
                    onChange={(value) => {
                      setPlantId(value);
                      clearFieldError("plantId");
                    }}
                  />
                </div>
                <select
                  className="hidden w-full min-w-0 rounded-xl border border-slate-300 px-3 py-3 md:block"
                  required
                  value={plantId}
                  onChange={(e) => {
                    setPlantId(e.target.value);
                    clearFieldError("plantId");
                  }}
                >
                  {plantOptions.map((option) => (
                    <option key={option.value || "select-plant"} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
                <FieldError message={fieldErrors.plantId} />
              </label>

              <div className="min-w-0 space-y-1 text-sm">
                <span className="font-medium text-slate-800">Category</span>
                {categoriesQuery.isLoading ? (
                  <div className="flex min-h-12 items-center rounded-xl border border-slate-300 px-3">
                    <InlineLoader label="Loading categories..." />
                  </div>
                ) : (
                  <>
                    <div className="md:hidden">
                      <MobileSelect
                        value={categoryId}
                        options={categoryOptions}
                        required
                        onChange={(value) => {
                          setCategoryId(value);
                          clearFieldError("categoryId");
                        }}
                      />
                    </div>
                    <select
                      className="hidden w-full min-w-0 rounded-xl border border-slate-300 px-3 py-3 md:block"
                      required
                      value={categoryId}
                      onChange={(e) => {
                        setCategoryId(e.target.value);
                        clearFieldError("categoryId");
                      }}
                    >
                      {categoryOptions.map((option) => (
                        <option key={option.value || "select-category"} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </>
                )}
                <FieldError message={fieldErrors.categoryId} />
                <button
                  type="button"
                  className="rounded-xl border border-[#C2410C] px-4 py-2 text-sm font-medium text-[#C2410C]"
                  onClick={() => setShowNewCategory((current) => !current)}
                >
                  {showNewCategory ? "Use Existing Category" : "Add Category"}
                </button>
              </div>
            </div>

            {showNewCategory ? (
              <div className="grid gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <label className="space-y-1 text-sm">
                  <span className="font-medium text-slate-800">New Category Name</span>
                  <input
                    className="w-full rounded-xl border border-slate-300 px-3 py-3"
                    value={newCategoryName}
                    onChange={(e) => {
                      setNewCategoryName(e.target.value);
                      clearFieldError("categoryName");
                    }}
                    placeholder="Enter category name"
                  />
                  <FieldError message={fieldErrors.categoryName} />
                </label>
                <label className="space-y-1 text-sm">
                  <span className="font-medium text-slate-800">Category Description</span>
                  <textarea
                    className="w-full rounded-xl border border-slate-300 px-3 py-3"
                    rows={2}
                    value={newCategoryDescription}
                    onChange={(e) => setNewCategoryDescription(e.target.value)}
                    placeholder="Optional description"
                  />
                </label>
                <div className="flex justify-end">
                  <ButtonLoader
                    className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
                    type="button"
                    isLoading={createExpenseCategory.isPending}
                    loadingText="Adding category..."
                    onClick={handleCreateCategory}
                    tone="neutral"
                  >
                    Save Category
                  </ButtonLoader>
                </div>
              </div>
            ) : null}

            <div className="grid gap-4 md:grid-cols-2">
              <label className="space-y-1 text-sm">
                <span className="font-medium text-slate-800">Amount (₹)</span>
                <input
                  className="w-full rounded-xl border border-slate-300 px-3 py-3"
                  inputMode="decimal"
                  placeholder="0.00"
                  value={amount}
                  onChange={(e) => {
                    setAmount(e.target.value);
                    clearFieldError("amount");
                  }}
                />
                <FieldError message={fieldErrors.amount} />
              </label>

              <label className="space-y-1 text-sm">
                <span className="font-medium text-slate-800">Expense Date</span>
                <input
                  className="w-full rounded-xl border border-slate-300 px-3 py-3"
                  type="date"
                  max={todayDate}
                  required
                  value={expenseDate}
                  onChange={(e) => {
                    setExpenseDate(e.target.value);
                    clearFieldError("expenseDate");
                  }}
                />
                <FieldError message={fieldErrors.expenseDate} />
              </label>
            </div>

            <label className="space-y-1 text-sm">
              <span className="font-medium text-slate-800">Payment Method</span>
              <div className="md:hidden">
                <MobileSelect
                  value={paymentMethod}
                  options={paymentMethodOptions}
                  onChange={(value) => {
                    setPaymentMethod(value as PaymentMethod);
                    clearFieldError("paymentMethod");
                  }}
                />
              </div>
              <select
                className="hidden w-full rounded-xl border border-slate-300 px-3 py-3 md:block"
                value={paymentMethod}
                onChange={(e) => {
                  setPaymentMethod(e.target.value as PaymentMethod);
                  clearFieldError("paymentMethod");
                }}
              >
                {paymentMethodOptions.map((option) => (
                  <option key={option.value || "select-payment-method"} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              <FieldError message={fieldErrors.paymentMethod} />
            </label>

            <label className="space-y-1 text-sm">
              <span className="font-medium text-slate-800">Payment Notes</span>
              <textarea
                className="w-full rounded-xl border border-slate-300 px-3 py-3"
                rows={2}
                value={paymentNotes}
                onChange={(e) => {
                  setPaymentNotes(e.target.value);
                  clearFieldError("paymentNotes");
                }}
                placeholder="UPI ref / cheque no / cash remarks"
              />
              <FieldError message={fieldErrors.paymentNotes} />
            </label>

            <label className="space-y-1 text-sm">
              <span className="font-medium text-slate-800">Cashier Account (Optional)</span>
              <select
                className="w-full rounded-xl border border-slate-300 px-3 py-3 bg-white text-slate-800"
                value={cashierId}
                onChange={(e) => setCashierId(e.target.value)}
              >
                <option value="">-- No Cashier / Paid from General Account --</option>
                {activeCashiers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.user.fullName}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1 text-sm">
              <span className="font-medium text-slate-800">Notes</span>
              <textarea
                className="w-full rounded-xl border border-slate-300 px-3 py-3"
                rows={3}
                value={notes}
                onChange={(e) => {
                  setNotes(e.target.value);
                  clearFieldError("notes");
                }}
                placeholder="Operational details"
              />
              <FieldError message={fieldErrors.notes} />
            </label>
          </div>

          <div className="min-w-0">
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">
              <p className="font-medium text-slate-900">Entry Preview</p>
              <div className="mt-3 space-y-3">
                <PreviewRow label="Plant" value={selectedPlantName} />
                <PreviewRow label="Category" value={selectedCategoryName} />
                <PreviewRow label="Amount" value={formattedAmount} />
                <PreviewRow label="Payment Method" value={formatPaymentMethod(paymentMethod)} />
                <PreviewRow label="Cashier" value={selectedCashierName} />
                <PreviewRow label="Date" value={expenseDate ? formatPreviewDate(expenseDate) : "Not selected"} />
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-col-reverse gap-3 border-t border-slate-200 pt-4 sm:flex-row sm:justify-end">
          <button
            type="button"
            className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
            onClick={() => router.push("/dashboard/expenses")}
          >
            Cancel
          </button>
          <ButtonLoader
            className="rounded-xl bg-[#C2410C] px-4 py-2 text-sm font-medium text-white"
            type="submit"
            isLoading={createExpense.isPending}
            loadingText="Saving expense..."
            disabled={Boolean(successMessage)}
          >
            Save Expense
          </ButtonLoader>
        </div>
      </form>
    </div>
  );
}

function PreviewRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-3 last:border-b-0 last:pb-0">
      <span className="text-slate-500">{label}</span>
      <span className="text-right font-medium text-slate-900">{value}</span>
    </div>
  );
}

function MobileSelect({
  value,
  options,
  onChange,
  required
}: {
  value: string;
  options: SelectOption[];
  onChange: (value: string) => void;
  required?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const selected = options.find((option) => option.value === value) ?? options[0];

  useEffect(() => {
    const close = (event: MouseEvent | TouchEvent) => {
      if (!rootRef.current) return;
      if (!rootRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };

    document.addEventListener("mousedown", close);
    document.addEventListener("touchstart", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("touchstart", close);
    };
  }, []);

  return (
    <div ref={rootRef} className="relative w-full min-w-0 max-w-full">
      {required ? <input required value={value} readOnly className="sr-only" tabIndex={-1} aria-hidden="true" /> : null}
      <button
        type="button"
        className="flex min-h-12 w-full min-w-0 max-w-full items-center justify-between rounded-xl border border-slate-300 bg-white px-3 py-3 text-left text-sm text-slate-900"
        onClick={() => setOpen((current) => !current)}
        aria-haspopup="listbox"
        aria-expanded={open}
      >
        <span className="truncate">{selected?.label ?? "-"}</span>
        <ChevronDown className={`h-4 w-4 flex-shrink-0 text-slate-500 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>

      {open ? (
        <div className="absolute inset-x-0 top-[calc(100%+6px)] z-30 max-h-60 overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-lg">
          {options.map((option) => (
            <button
              key={option.value || option.label}
              type="button"
              className={`block w-full px-3 py-3 text-left text-sm ${option.value === value ? "bg-blue-600 text-white" : "text-slate-700 hover:bg-slate-50"}`}
              onClick={() => {
                onChange(option.value);
                setOpen(false);
              }}
            >
              {option.label}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function formatPreviewDate(value: string) {
  const date = new Date(`${value}T12:00:00.000Z`);
  return Number.isNaN(date.getTime())
    ? "Not selected"
    : date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}
