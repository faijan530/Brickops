"use client";

import Link from "next/link";
import { FormEvent, type ReactNode, useState } from "react";
import { CheckCircle2, Send } from "lucide-react";
import { getErrorMessage } from "@/utils/error";
import { readMarketingAttribution, submitPublicLead } from "@/modules/marketing/public-api";

type FormState = {
  name: string;
  mobile: string;
  businessName: string;
  cityDistrict: string;
  state: string;
  numberOfPlants: string;
  message: string;
  consent: boolean;
};

const initialState: FormState = {
  name: "",
  mobile: "",
  businessName: "",
  cityDistrict: "",
  state: "",
  numberOfPlants: "",
  message: "",
  consent: false
};

export function DemoLeadForm({ compact = false }: { compact?: boolean }) {
  const [form, setForm] = useState<FormState>(initialState);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [enquiryId, setEnquiryId] = useState<string | null>(null);

  const update = <K extends keyof FormState>(key: K, value: FormState[K]) => setForm((current) => ({ ...current, [key]: value }));

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    if (!form.consent) {
      setError("Please confirm that we may contact you about your BrickOps enquiry.");
      return;
    }
    setPending(true);
    try {
      const attribution = readMarketingAttribution(typeof window === "undefined" ? "" : window.location.search);
      const result = await submitPublicLead(
        {
          name: form.name.trim(),
          mobile: form.mobile.trim(),
          businessName: form.businessName.trim() || undefined,
          cityDistrict: form.cityDistrict.trim() || undefined,
          state: form.state.trim() || undefined,
          numberOfPlants: form.numberOfPlants ? Number(form.numberOfPlants) : undefined,
          message: form.message.trim() || undefined,
          consent: form.consent,
          ...attribution
        },
        typeof window === "undefined" ? "/book-demo" : window.location.pathname
      );
      setEnquiryId(result.enquiryId);
      setForm(initialState);
    } catch (err) {
      setError(getErrorMessage(err, "We could not submit your demo request. Please try again or contact us directly."));
    } finally {
      setPending(false);
    }
  };

  if (enquiryId) {
    return (
      <div role="status" className="rounded-[28px] border border-emerald-200 bg-[linear-gradient(145deg,#effdf6_0%,#ffffff_86%)] p-6 shadow-[0_18px_50px_rgba(5,150,105,0.08)] sm:p-8">
        <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700"><CheckCircle2 className="h-6 w-6" /></span>
        <h2 className="mt-5 text-2xl font-bold tracking-tight text-[#0F1B33]">Demo request received</h2>
        <p className="mt-2 text-sm leading-6 text-slate-600">Our team can use your enquiry details to contact you about BrickOps. Reference: <span className="font-mono text-xs">{enquiryId}</span>.</p>
        <button type="button" onClick={() => setEnquiryId(null)} className="mt-5 min-h-11 rounded-xl border border-emerald-300 bg-white px-4 text-sm font-bold text-emerald-800">Send another enquiry</button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="rounded-[28px] border border-slate-200 bg-white p-5 shadow-[0_20px_60px_rgba(15,27,51,0.06)] sm:p-7">
      <div className={compact ? "grid gap-4" : "grid gap-4 sm:grid-cols-2"}>
        <Field label="Your name" required><input required minLength={2} maxLength={120} autoComplete="name" value={form.name} onChange={(e) => update("name", e.target.value)} className={inputClass} /></Field>
        <Field label="Mobile number" hint="10-digit Indian mobile number" required><input required inputMode="numeric" pattern="[6-9][0-9]{9}" minLength={10} maxLength={10} autoComplete="tel" value={form.mobile} onChange={(e) => update("mobile", e.target.value.replace(/\D/g, "").slice(0, 10))} className={inputClass} /></Field>
        <Field label="Business / factory name"><input maxLength={160} autoComplete="organization" value={form.businessName} onChange={(e) => update("businessName", e.target.value)} className={inputClass} /></Field>
        <Field label="City / district"><input maxLength={120} autoComplete="address-level2" value={form.cityDistrict} onChange={(e) => update("cityDistrict", e.target.value)} className={inputClass} /></Field>
        <Field label="State"><input maxLength={120} autoComplete="address-level1" value={form.state} onChange={(e) => update("state", e.target.value)} className={inputClass} /></Field>
        <Field label="Number of plants"><input type="number" inputMode="numeric" min={1} max={100} value={form.numberOfPlants} onChange={(e) => update("numberOfPlants", e.target.value)} className={inputClass} /></Field>
        <div className={compact ? "" : "sm:col-span-2"}><Field label="What would you like to see in the demo?"><textarea maxLength={1000} rows={4} value={form.message} onChange={(e) => update("message", e.target.value)} className={`${inputClass} h-auto py-3`} /></Field></div>
      </div>
      <label className="mt-5 flex cursor-pointer items-start gap-3 rounded-2xl border border-slate-200 bg-[#F8FAFC] p-4 text-sm leading-6 text-slate-600">
        <input required type="checkbox" checked={form.consent} onChange={(e) => update("consent", e.target.checked)} className="mt-1 h-4 w-4 rounded border-slate-300 accent-[#E9500E]" />
        <span>I agree that JASIQ Labs may contact me about this BrickOps enquiry. See the <Link href="/privacy" className="font-bold text-[#D9470A] underline underline-offset-2">Privacy Policy</Link>.</span>
      </label>
      {error ? <p role="alert" className="mt-4 rounded-2xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p> : null}
      <button disabled={pending} type="submit" className="mt-5 inline-flex min-h-[52px] w-full items-center justify-center rounded-2xl bg-[#E9500E] px-6 font-bold text-white shadow-[0_14px_34px_rgba(233,80,14,0.22)] transition hover:bg-orange-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-orange-200 disabled:cursor-not-allowed disabled:opacity-60">{pending ? "Submitting..." : <><span>Request Free Demo</span><Send className="ml-2 h-4 w-4" /></>}</button>
      <p className="mt-3 text-center text-xs leading-5 text-slate-500">No GSTIN or detailed operational data is required to request a demo.</p>
    </form>
  );
}

const inputClass = "mt-1.5 min-h-12 w-full rounded-2xl border border-slate-200 bg-[#F8FAFC] px-4 text-base text-slate-950 outline-none transition placeholder:text-slate-400 focus:border-orange-400 focus:bg-white focus:ring-4 focus:ring-orange-100";

function Field({ label, hint, required, children }: { label: string; hint?: string; required?: boolean; children: ReactNode }) {
  return <label className="block text-sm font-bold text-[#0F1B33]"><span>{label}{required ? <span aria-hidden="true" className="text-red-600"> *</span> : null}</span>{children}{hint ? <span className="mt-1 block text-xs font-normal text-slate-500">{hint}</span> : null}</label>;
}
