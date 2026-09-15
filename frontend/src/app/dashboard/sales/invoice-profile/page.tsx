"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { PageBackLink } from "@/components/dashboard/navigation/PageBackLink";
import { CardSkeleton } from "@/components/ui/loading";
import { useInvoiceProfile, useUpdateInvoiceProfile } from "@/modules/sales/hooks";
import { useAuthStore } from "@/store/auth.store";

const GST_STATES = [
  ["01", "Jammu and Kashmir"], ["02", "Himachal Pradesh"], ["03", "Punjab"], ["04", "Chandigarh"],
  ["05", "Uttarakhand"], ["06", "Haryana"], ["07", "Delhi"], ["08", "Rajasthan"], ["09", "Uttar Pradesh"],
  ["10", "Bihar"], ["11", "Sikkim"], ["12", "Arunachal Pradesh"], ["13", "Nagaland"], ["14", "Manipur"],
  ["15", "Mizoram"], ["16", "Tripura"], ["17", "Meghalaya"], ["18", "Assam"], ["19", "West Bengal"],
  ["20", "Jharkhand"], ["21", "Odisha"], ["22", "Chhattisgarh"], ["23", "Madhya Pradesh"], ["24", "Gujarat"],
  ["26", "Dadra and Nagar Haveli and Daman and Diu"], ["27", "Maharashtra"], ["29", "Karnataka"], ["30", "Goa"],
  ["31", "Lakshadweep"], ["32", "Kerala"], ["33", "Tamil Nadu"], ["34", "Puducherry"],
  ["35", "Andaman and Nicobar Islands"], ["36", "Telangana"], ["37", "Andhra Pradesh"], ["38", "Ladakh"]
] as const;

type FormState = {
  businessName: string;
  legalName: string;
  addressLine1: string;
  addressLine2: string;
  city: string;
  district: string;
  state: string;
  stateCode: string;
  postalCode: string;
  phone: string;
  email: string;
  invoiceTerms: string;
};

const emptyForm: FormState = {
  businessName: "",
  legalName: "",
  addressLine1: "",
  addressLine2: "",
  city: "",
  district: "",
  state: "Maharashtra",
  stateCode: "27",
  postalCode: "",
  phone: "",
  email: "",
  invoiceTerms: ""
};

export default function InvoiceProfilePage() {
  const activePlantId = useAuthStore((s) => s.activePlantId);
  const roleName = useAuthStore((s) => s.user?.role?.name);
  const canManage = roleName === "Owner" || roleName === "Manager";
  const profile = useInvoiceProfile(canManage ? activePlantId || undefined : undefined);
  const updateProfile = useUpdateInvoiceProfile();
  const [form, setForm] = useState<FormState>(emptyForm);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!profile.data) return;
    setForm({
      businessName: profile.data.businessName ?? "",
      legalName: profile.data.legalName ?? "",
      addressLine1: profile.data.addressLine1 ?? "",
      addressLine2: profile.data.addressLine2 ?? "",
      city: profile.data.city ?? "",
      district: profile.data.district ?? "",
      state: profile.data.state ?? "",
      stateCode: profile.data.stateCode ?? "",
      postalCode: profile.data.postalCode ?? "",
      phone: profile.data.phone ?? "",
      email: profile.data.email ?? "",
      invoiceTerms: profile.data.invoiceTerms ?? ""
    });
  }, [profile.data]);

  const previewAddress = useMemo(() => [
    form.addressLine1,
    form.addressLine2,
    form.city,
    form.district,
    form.state,
    form.postalCode
  ].map((value) => value.trim()).filter(Boolean).join(", "), [form]);

  const set = (field: keyof FormState, value: string) => setForm((current) => ({ ...current, [field]: value }));

  const save = async () => {
    setMessage(null);
    setError(null);
    if (!activePlantId) return setError("Select a plant before editing invoice details.");
    if (!profile.data) return setError("Reload the invoice profile before saving changes.");
    if (!form.businessName.trim()) return setError("Business / trade name is required.");
    if (!form.addressLine1.trim() || !form.city.trim() || !form.state.trim()) return setError("Complete the business address.");
    if (!/^\d{6}$/.test(form.postalCode.trim())) return setError("PIN code must contain exactly 6 digits.");
    if (form.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) return setError("Enter a valid billing email address.");

    try {
      await updateProfile.mutateAsync({
        plantId: activePlantId,
        businessName: form.businessName.trim(),
        legalName: form.legalName.trim() || null,
        addressLine1: form.addressLine1.trim(),
        addressLine2: form.addressLine2.trim() || null,
        city: form.city.trim(),
        district: form.district.trim() || null,
        state: form.state.trim(),
        stateCode: form.stateCode || null,
        postalCode: form.postalCode.trim(),
        phone: form.phone.trim() || null,
        email: form.email.trim() || null,
        invoiceTerms: form.invoiceTerms.trim() || null
      });
      setMessage("Business & Invoice Profile saved. New invoices will use these details; existing invoices remain unchanged.");
    } catch (err: any) {
      setError(err?.userMessage ?? err?.response?.data?.error?.userMessage ?? err?.message ?? "Unable to save invoice profile.");
    }
  };

  if (!canManage) {
    return (
      <div className="space-y-4">
        <PageBackLink href="/dashboard/invoices" label="Back to Invoices" />
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">Only Owner or Manager accounts can change business details printed on future invoices.</div>
      </div>
    );
  }

  if (!activePlantId) {
    return <div className="space-y-4"><PageBackLink href="/dashboard/invoices" label="Back to Invoices" /><div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">Select a plant before configuring its invoice profile.</div></div>;
  }

  if (profile.isLoading) return <div className="space-y-4"><PageBackLink href="/dashboard/invoices" label="Back to Invoices" /><CardSkeleton /><CardSkeleton /></div>;

  if (profile.error || !profile.data) {
    return (
      <div className="space-y-4">
        <PageBackLink href="/dashboard/invoices" label="Back to Invoices" />
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-700">
          <p className="font-semibold">Unable to load this plant&apos;s invoice profile.</p>
          <p className="mt-1">No changes can be saved until the existing profile loads successfully.</p>
          <button type="button" onClick={() => void profile.refetch()} className="mt-3 rounded-xl border border-rose-300 bg-white px-4 py-2 font-semibold text-rose-700">Retry</button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-24 md:pb-8">
      <PageBackLink href="/dashboard/invoices" label="Back to Invoices" />

      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-slate-900">Business & Invoice Profile</h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-600">These details are frozen into each new invoice when the sale is posted. Updating this profile never rewrites an already-issued invoice.</p>
        </div>
        <Link href="/dashboard/sales/gst-settings" className="inline-flex self-start rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-[#1D4ED8] hover:bg-slate-50">GST & Tax Settings</Link>
      </div>

      {error ? <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">{error}</div> : null}
      {message ? <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">{message}</div> : null}

      <section className={`rounded-2xl border p-4 ${profile.data.readiness.ready ? "border-emerald-200 bg-emerald-50" : "border-amber-200 bg-amber-50"}`}>
        <div className="font-semibold text-slate-900">Invoice profile: {profile.data.readiness.ready ? "Ready" : "Setup required"}</div>
        {!profile.data.readiness.ready ? <p className="mt-1 text-sm text-slate-700">Complete the required business name, address, city, state and PIN before relying on the profile for customer-facing invoices.</p> : null}
      </section>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.2fr)_minmax(360px,0.8fr)]">
        <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Business identity</h2>
            <p className="text-sm text-slate-600">GSTIN remains controlled by GST & Tax Settings so tax identity cannot drift between screens.</p>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Business / Trade Name" required><input value={form.businessName} onChange={(e) => set("businessName", e.target.value)} /></Field>
            <Field label="Legal Name (Optional)"><input value={form.legalName} onChange={(e) => set("legalName", e.target.value)} /></Field>
            <Field label="GSTIN (Read-only)"><input disabled value={profile.data.gstin ?? "Not configured"} /></Field>
            <Field label="Phone"><input inputMode="tel" value={form.phone} onChange={(e) => set("phone", e.target.value)} /></Field>
            <Field label="Billing Email"><input inputMode="email" value={form.email} onChange={(e) => set("email", e.target.value)} /></Field>
          </div>

          <div className="border-t border-slate-100 pt-5">
            <h2 className="text-lg font-semibold text-slate-900">Invoice address</h2>
            <div className="mt-4 grid gap-4 md:grid-cols-2">
              <Field label="Address Line 1" required className="md:col-span-2"><input value={form.addressLine1} onChange={(e) => set("addressLine1", e.target.value)} /></Field>
              <Field label="Address Line 2"><input value={form.addressLine2} onChange={(e) => set("addressLine2", e.target.value)} /></Field>
              <Field label="City" required><input value={form.city} onChange={(e) => set("city", e.target.value)} /></Field>
              <Field label="District"><input value={form.district} onChange={(e) => set("district", e.target.value)} /></Field>
              <Field label="State" required>
                <select value={form.stateCode} onChange={(e) => {
                  const option = GST_STATES.find(([code]) => code === e.target.value);
                  setForm((current) => ({ ...current, stateCode: e.target.value, state: option?.[1] ?? current.state }));
                }}>
                  <option value="">Select state</option>
                  {GST_STATES.map(([code, name]) => <option key={code} value={code}>{code} — {name}</option>)}
                </select>
              </Field>
              <Field label="PIN Code" required><input inputMode="numeric" maxLength={6} value={form.postalCode} onChange={(e) => set("postalCode", e.target.value.replace(/\D/g, ""))} /></Field>
            </div>
          </div>

          <Field label="Invoice Terms / Notes (Optional)"><textarea rows={4} maxLength={500} value={form.invoiceTerms} onChange={(e) => set("invoiceTerms", e.target.value)} placeholder="Example: Payment due within 15 days." /></Field>

          <div className="flex justify-end">
            <button type="button" disabled={updateProfile.isPending} onClick={save} className="rounded-xl bg-[#C2410C] px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50">{updateProfile.isPending ? "Saving…" : "Save Invoice Profile"}</button>
          </div>
        </section>

        <aside className="xl:sticky xl:top-24 xl:self-start">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-orange-700">Invoice Header Preview</p>
            <h2 className="mt-3 text-2xl font-bold text-slate-900">{form.businessName.trim() || "Business Name"}</h2>
            {form.legalName.trim() && form.legalName.trim() !== form.businessName.trim() ? <p className="mt-1 text-sm text-slate-600">Legal Name: {form.legalName}</p> : null}
            <p className="mt-3 text-sm leading-6 text-slate-700">{previewAddress || "Complete the business address to preview it here."}</p>
            {profile.data.gstin ? <p className="mt-2 text-sm font-semibold text-slate-800">GSTIN: {profile.data.gstin}{form.stateCode ? ` · State Code ${form.stateCode}` : ""}</p> : <p className="mt-2 text-sm text-slate-500">Non-GST / GSTIN not configured</p>}
            <div className="mt-3 text-sm text-slate-600">
              {form.phone.trim() ? <div>{form.phone}</div> : null}
              {form.email.trim() ? <div>{form.email}</div> : null}
            </div>
            <div className="mt-5 border-t border-dashed border-slate-300 pt-4">
              <div className="flex items-center justify-between"><span className="text-sm text-slate-600">Document</span><strong className="text-slate-900">TAX INVOICE / INVOICE</strong></div>
              <p className="mt-3 text-xs text-slate-500">Actual GST title, tax values and customer details come from the immutable sale snapshot at posting time.</p>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}

function Field({ label, required = false, className = "", children }: { label: string; required?: boolean; className?: string; children: React.ReactNode }) {
  return (
    <label className={`space-y-1.5 ${className}`}>
      <span className="text-sm font-medium text-slate-800">{label}{required ? <span className="text-rose-600"> *</span> : null}</span>
      <div className="[&_input]:w-full [&_input]:rounded-xl [&_input]:border [&_input]:border-slate-300 [&_input]:px-3 [&_input]:py-2.5 [&_input]:text-sm [&_input:disabled]:bg-slate-100 [&_select]:w-full [&_select]:rounded-xl [&_select]:border [&_select]:border-slate-300 [&_select]:px-3 [&_select]:py-2.5 [&_select]:text-sm [&_textarea]:w-full [&_textarea]:rounded-xl [&_textarea]:border [&_textarea]:border-slate-300 [&_textarea]:px-3 [&_textarea]:py-2.5 [&_textarea]:text-sm">{children}</div>
    </label>
  );
}
