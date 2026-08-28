"use client";

import Link from "next/link";
import { FormEvent, type ReactNode, useState } from "react";
import { ArrowRight, CheckCircle2, Send, ShieldCheck } from "lucide-react";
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

const indianStates = [
  "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chhattisgarh",
  "Goa", "Gujarat", "Haryana", "Himachal Pradesh", "Jharkhand",
  "Karnataka", "Kerala", "Madhya Pradesh", "Maharashtra", "Manipur",
  "Meghalaya", "Mizoram", "Nagaland", "Odisha", "Punjab",
  "Rajasthan", "Sikkim", "Tamil Nadu", "Telangana", "Tripura",
  "Uttar Pradesh", "Uttarakhand", "West Bengal", "Delhi", "Jammu and Kashmir",
  "Ladakh", "Other"
];

export function DemoLeadForm({
  compact = false,
  title,
  subtitle
}: {
  compact?: boolean;
  title?: ReactNode;
  subtitle?: ReactNode;
}) {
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
      <div role="status" className="rounded-[24px] border border-emerald-200 bg-[linear-gradient(145deg,#effdf6_0%,#ffffff_86%)] p-6 shadow-[0_18px_50px_rgba(5,150,105,0.08)] sm:p-8">
        <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700"><CheckCircle2 className="h-6 w-6" /></span>
        <h2 className="mt-5 text-2xl font-bold tracking-tight text-[#0F1B33]">Demo request received</h2>
        <p className="mt-2 text-sm leading-6 text-slate-600">Our team can use your enquiry details to contact you about BrickOps. Reference: <span className="font-mono text-xs">{enquiryId}</span>.</p>
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <Link
            href="/register?plan=FREE&cycle=MONTHLY"
            className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[#E9500E] px-5 text-sm font-bold text-white shadow-sm transition hover:bg-[#d4470c]"
          >
            Start FREE Plan
            <ArrowRight className="ml-2 h-4 w-4" />
          </Link>
          <button
            type="button"
            onClick={() => setEnquiryId(null)}
            className="min-h-11 rounded-xl border border-emerald-300 bg-white px-4 text-sm font-bold text-emerald-800 transition hover:bg-emerald-50"
          >
            Send another enquiry
          </button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="rounded-xl sm:rounded-2xl border border-slate-200/90 bg-white p-3.5 sm:p-6 lg:p-6.5 shadow-[0_16px_50px_rgba(15,27,51,0.04)]">
      {title || subtitle ? (
        <div className="mb-3 sm:mb-4.5 border-b border-slate-100 pb-2.5 sm:pb-3">
          {subtitle ? <p className="text-[11px] sm:text-xs font-bold uppercase tracking-[0.16em] text-[#E9500E]">{subtitle}</p> : null}
          {title ? <h2 className="mt-1 text-base sm:text-xl font-bold tracking-tight text-[#0F1B33]">{title}</h2> : null}
        </div>
      ) : null}
      <div className="grid grid-cols-1 gap-2.5 sm:gap-3.5 sm:grid-cols-2">
        <Field label="Your name" required>
          <input required minLength={2} maxLength={120} autoComplete="name" placeholder="Enter your full name" value={form.name} onChange={(e) => update("name", e.target.value)} className={inputClass} />
        </Field>
        
        <Field label="Mobile number" hint="10-digit Indian mobile number" required>
          <input required inputMode="numeric" pattern="[6-9][0-9]{9}" minLength={10} maxLength={10} autoComplete="tel" placeholder="Enter 10-digit mobile number" value={form.mobile} onChange={(e) => update("mobile", e.target.value.replace(/\D/g, "").slice(0, 10))} className={inputClass} />
        </Field>

        <div className="sm:col-span-2">
          <Field label="Business / factory name" required>
            <input maxLength={160} autoComplete="organization" placeholder="Enter business or factory name" value={form.businessName} onChange={(e) => update("businessName", e.target.value)} className={inputClass} />
          </Field>
        </div>

        <Field label="City / district" required>
          <input maxLength={120} autoComplete="address-level2" placeholder="Enter city or district" value={form.cityDistrict} onChange={(e) => update("cityDistrict", e.target.value)} className={inputClass} />
        </Field>

        <Field label="State" required>
          <div className="relative mt-0.5">
            <select
              value={form.state}
              onChange={(e) => update("state", e.target.value)}
              className={`${inputClass} mt-0 appearance-none bg-none pr-9 cursor-pointer ${!form.state ? "text-slate-400 font-normal" : "text-slate-900"}`}
            >
              <option value="" disabled hidden>Select state</option>
              {indianStates.map((st) => (
                <option key={st} value={st} className="text-slate-900">{st}</option>
              ))}
            </select>
            <div className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400">
              <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
              </svg>
            </div>
          </div>
        </Field>

        <div className="sm:col-span-2">
          <Field label="Number of plants" required>
            <input type="number" inputMode="numeric" min={1} max={100} placeholder="Enter number of plants" value={form.numberOfPlants} onChange={(e) => update("numberOfPlants", e.target.value)} className={inputClass} />
          </Field>
        </div>

        <div className="sm:col-span-2">
          <Field label="What would you like to see in the demo?">
            <textarea maxLength={1000} rows={3} placeholder="Tell us your key requirements or workflows you want to explore" value={form.message} onChange={(e) => update("message", e.target.value)} className={`${inputClass} !h-[92px] sm:!h-[96px] !min-h-[92px] resize-none !py-2.5 !px-3.5`} />
          </Field>
        </div>
      </div>

      <label className="mt-3.5 sm:mt-4 flex cursor-pointer items-start gap-2 text-xs leading-5 text-slate-600">
        <input required type="checkbox" checked={form.consent} onChange={(e) => update("consent", e.target.checked)} className="mt-0.5 h-4 w-4 flex-none rounded border-slate-300 accent-[#E9500E]" />
        <span>I agree that JASIQ Labs may contact me about this BrickOps enquiry. See the <Link href="/privacy" className="font-bold text-[#E9500E] underline underline-offset-2 hover:text-orange-700">Privacy Policy</Link>.</span>
      </label>

      {error ? <p role="alert" className="mt-3 rounded-lg border border-red-200 bg-red-50 p-2.5 text-xs text-red-700">{error}</p> : null}

      <button disabled={pending} type="submit" className="mt-4 sm:mt-5 inline-flex !min-h-[44px] sm:!min-h-[48px] w-full items-center justify-center gap-2 rounded-lg bg-[#E9500E] px-4 text-xs sm:text-sm font-bold text-white shadow-[0_8px_20px_rgba(233,80,14,0.20)] transition-all hover:bg-[#D9470A] hover:shadow-[0_10px_24px_rgba(233,80,14,0.30)] active:scale-[0.99] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-orange-100 disabled:cursor-not-allowed disabled:opacity-60">
        {pending ? "Submitting..." : <><span>Request Free Demo</span><Send className="h-4 w-4" /></>}
      </button>

      <div className="mt-3 sm:mt-3.5 flex items-center justify-center gap-1.5 text-xs text-slate-500 font-normal">
        <ShieldCheck className="h-4 w-4 text-emerald-600 flex-none" />
        <span className="text-[11px] sm:text-xs">No GSTIN or detailed operational data is required to request a demo.</span>
      </div>
    </form>
  );
}

const inputClass = "mt-0.5 !min-h-[40px] sm:!min-h-[44px] !h-10 sm:!h-[44px] w-full !rounded-lg border border-slate-200 bg-[#F8FAFC] !px-3 sm:!px-3.5 !py-2 text-xs sm:text-sm text-slate-900 outline-none transition-all placeholder:text-slate-400 placeholder:font-normal hover:border-slate-300 focus:border-[#E9500E] focus:bg-white focus:ring-4 focus:ring-[#E9500E]/10";

function Field({ label, hint, required, children }: { label: string; hint?: string; required?: boolean; children: ReactNode }) {
  return (
    <label className="block text-xs font-semibold text-[#0F1B33]">
      <span>{label}{required ? <span aria-hidden="true" className="text-red-500"> *</span> : null}</span>
      {children}
      {hint ? <span className="mt-0.5 block text-[10px] sm:text-[11px] font-normal text-slate-400">{hint}</span> : null}
    </label>
  );
}

export default DemoLeadForm;

