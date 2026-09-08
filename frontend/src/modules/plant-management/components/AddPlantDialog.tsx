"use client";

import { FormEvent, useState } from "react";
import { Building2, X } from "lucide-react";
import { useCreatePlant } from "../hooks";
import { getErrorMessage } from "@/utils/error";

type Props = {
  open: boolean;
  onClose: () => void;
  onCreated?: (plantName: string) => void;
};

type FormState = {
  name: string;
  address: string;
  state: string;
  district: string;
  mobile: string;
};

const initialForm: FormState = {
  name: "",
  address: "",
  state: "",
  district: "",
  mobile: ""
};

const mobilePattern = /^[6-9]\d{9}$/;

export function AddPlantDialog({ open, onClose, onCreated }: Props) {
  const createPlant = useCreatePlant();
  const [form, setForm] = useState<FormState>(initialForm);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const update = (field: keyof FormState, value: string) => {
    setForm((current) => ({ ...current, [field]: value }));
    setError(null);
  };

  const close = () => {
    if (createPlant.isPending) return;
    setForm(initialForm);
    setError(null);
    onClose();
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const name = form.name.trim();
    const address = form.address.trim();
    const state = form.state.trim();
    const district = form.district.trim();
    const mobile = form.mobile.trim();

    if (name.length < 2 || name.length > 120) {
      setError("Plant name must be between 2 and 120 characters.");
      return;
    }
    if (address.length < 5 || address.length > 200) {
      setError("Plant address must be between 5 and 200 characters.");
      return;
    }
    if (state.length < 2 || state.length > 80 || district.length < 2 || district.length > 80) {
      setError("Please enter a valid state and district.");
      return;
    }
    if (mobile && !mobilePattern.test(mobile)) {
      setError("Enter a valid 10-digit Indian mobile number.");
      return;
    }

    try {
      const plant = await createPlant.mutateAsync({
        name,
        address,
        state,
        district,
        ...(mobile ? { mobile } : {})
      });
      setForm(initialForm);
      setError(null);
      onClose();
      onCreated?.(plant.name);
    } catch (creationError) {
      setError(getErrorMessage(creationError, "Unable to create plant. Please review the details and your plan limit."));
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/35 p-0 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-labelledby="add-plant-title">
      <form onSubmit={submit} className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-3xl">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-orange-50 text-[#C2410C]">
              <Building2 className="h-5 w-5" />
            </span>
            <div>
              <h3 id="add-plant-title" className="text-lg font-semibold text-slate-950">Add New Plant</h3>
              <p className="mt-1 text-sm text-slate-600">Create another operational plant. You can assign its responsible person after creation.</p>
            </div>
          </div>
          <button type="button" onClick={close} disabled={createPlant.isPending} className="rounded-xl p-2 text-slate-500 hover:bg-slate-100 disabled:opacity-50" aria-label="Close">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-5 space-y-4">
          <Field label="Plant Name" required value={form.name} maxLength={120} placeholder="e.g. Rewa Plant" onChange={(value) => update("name", value)} />
          <label className="block text-sm font-semibold text-slate-700">
            Plant Address <span className="text-rose-600">*</span>
            <textarea
              required
              minLength={5}
              maxLength={200}
              value={form.address}
              onChange={(event) => update("address", event.target.value)}
              placeholder="Enter full plant address"
              className="mt-2 min-h-24 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm font-normal text-slate-900 outline-none focus:border-[#C2410C] focus:ring-2 focus:ring-orange-100"
            />
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="State" required value={form.state} maxLength={80} placeholder="State" onChange={(value) => update("state", value)} />
            <Field label="District" required value={form.district} maxLength={80} placeholder="District" onChange={(value) => update("district", value)} />
          </div>
          <Field label="Plant Mobile" value={form.mobile} maxLength={10} inputMode="numeric" placeholder="Optional 10-digit mobile" onChange={(value) => update("mobile", value.replace(/\D/g, "").slice(0, 10))} />
        </div>

        <div className="mt-5 rounded-2xl bg-slate-50 p-3 text-xs leading-5 text-slate-600">
          Plant creation follows your current plan&apos;s plant limit. The new plant will be available to you immediately after it is created.
        </div>

        {error ? <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</div> : null}

        <div className="mt-5 flex gap-3">
          <button type="button" onClick={close} disabled={createPlant.isPending} className="min-h-11 flex-1 rounded-xl border border-slate-300 px-4 text-sm font-semibold text-slate-700 disabled:opacity-50">Cancel</button>
          <button type="submit" disabled={createPlant.isPending} className="min-h-11 flex-1 rounded-xl bg-[#E9500E] px-4 text-sm font-semibold text-white disabled:opacity-60">
            {createPlant.isPending ? "Creating..." : "Create Plant"}
          </button>
        </div>
      </form>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  required = false,
  ...inputProps
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
} & Omit<React.InputHTMLAttributes<HTMLInputElement>, "value" | "onChange">) {
  return (
    <label className="block text-sm font-semibold text-slate-700">
      {label} {required ? <span className="text-rose-600">*</span> : null}
      <input
        {...inputProps}
        required={required}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="mt-2 block min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-normal text-slate-900 outline-none focus:border-[#C2410C] focus:ring-2 focus:ring-orange-100"
      />
    </label>
  );
}
