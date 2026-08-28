"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { ArrowRight, CheckCircle2, ShieldCheck } from "lucide-react";
import { getErrorMessage } from "@/utils/error";
import { readMarketingAttribution, submitPublicLead } from "@/modules/marketing/public-api";

type FormState = {
  name: string;
  mobile: string;
  plantType: string;
  cityDistrict: string;
  currentManagement: string;
  consent: boolean;
};

const plantTypes = [
  "Fly Ash Brick",
  "Paver / Interlock",
  "Concrete Block",
  "AAC Block",
  "Hollow Block",
  "Solid Block",
  "Multiple Products",
  "Other"
];

const managementOptions = [
  "Registers / Paper Notebooks",
  "Excel / Spreadsheets",
  "Custom / Other Software",
  "No formal system / Memory"
];

const initialState: FormState = {
  name: "",
  mobile: "",
  plantType: "Fly Ash Brick",
  cityDistrict: "",
  currentManagement: "",
  consent: true
};

export function BookDemoFoundingForm() {
  const [form, setForm] = useState<FormState>(initialState);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [enquiryId, setEnquiryId] = useState<string | null>(null);

  const update = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((current) => ({ ...current, [key]: value }));

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);

    if (!form.plantType) {
      setError("Please select your plant type.");
      return;
    }
    if (!form.currentManagement) {
      setError("Please select how you manage your plant today.");
      return;
    }

    setPending(true);
    try {
      const attribution = readMarketingAttribution(typeof window === "undefined" ? "" : window.location.search);
      const combinedMessage = `Plant Type: ${form.plantType} | Current System: ${form.currentManagement}`;

      const result = await submitPublicLead(
        {
          name: form.name.trim(),
          mobile: form.mobile.trim(),
          cityDistrict: form.cityDistrict.trim() || undefined,
          message: combinedMessage,
          consent: true,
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
      <div role="status" className="rounded-2xl sm:rounded-3xl border border-emerald-200 bg-[linear-gradient(145deg,#effdf6_0%,#ffffff_86%)] p-6 shadow-[0_20px_50px_rgba(5,150,105,0.1)] sm:p-8">
        <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
          <CheckCircle2 className="h-6 w-6" />
        </span>
        <h2 className="mt-5 text-2xl font-black tracking-tight text-[#0F1B33]">
          Demo Slot Reserved!
        </h2>
        <p className="mt-2 text-sm leading-6 text-slate-600">
          Thank you for claiming your founding plant demo. Our team will contact you on WhatsApp / phone shortly to activate your walkthrough.
        </p>
        <div className="mt-4 rounded-xl border border-emerald-200/80 bg-white p-3.5">
          <p className="text-xs font-semibold text-slate-500">Enquiry Reference ID:</p>
          <p className="mt-0.5 font-mono text-sm font-bold text-emerald-800">{enquiryId}</p>
        </div>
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
            className="inline-flex min-h-11 items-center justify-center rounded-xl border border-emerald-300 bg-white px-5 text-sm font-bold text-emerald-800 shadow-xs hover:bg-emerald-50 transition-all"
          >
            Submit Another Request
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="relative overflow-hidden rounded-2xl sm:rounded-3xl border border-slate-200/90 bg-white shadow-[0_20px_50px_rgba(15,27,51,0.08)]">
      {/* Industrial Machine & Factory Visual Header (Full Visibility) */}
      <div className="relative isolate overflow-hidden bg-slate-950">
        {/* Real brick plant machine photo - clear & vibrant */}
        <div className="relative h-48 sm:h-56 md:h-60 w-full overflow-hidden">
          <img
            src="/marketing/factory-plant-hero.jpg"
            alt="Brick manufacturing plant machinery, fly ash bricks and aggregate yard"
            className="h-full w-full object-cover object-[center_42%] brightness-[1.02] contrast-[1.03]"
          />
          {/* Subtle gradient scrim only at the bottom and top edges so machine is 100% clearly visible */}
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0A1120] via-black/20 to-black/40" />

          {/* Bottom Title overlay */}
          <div className="absolute bottom-2.5 left-3 right-3 sm:bottom-3.5 sm:left-4 sm:right-4 text-left">
            <h2 className="text-lg sm:text-2xl font-black tracking-tight text-white drop-shadow-[0_2px_8px_rgba(0,0,0,0.8)] leading-tight">
              First 100 Verified Brick Plants <span className="text-[#34D399]">Get BrickOps FREE!</span>
            </h2>
            <p className="mt-0.5 text-[11px] sm:text-xs font-semibold text-slate-100 drop-shadow-[0_1px_4px_rgba(0,0,0,0.8)]">
              Fly Ash Bricks • Paver Blocks • Concrete Blocks • AAC Blocks • Hollow Blocks
            </p>
          </div>
        </div>
      </div>

      <div className="p-4 sm:p-6 lg:p-7">
        {/* Fill Demo Form Header */}
        <div className="mb-3.5 flex items-center justify-between border-b border-slate-100 pb-2.5">
          <div>
            <h3 className="text-sm sm:text-base font-black tracking-tight text-[#0F1B33]">
              Fill Demo Form
            </h3>
            <p className="text-[11px] sm:text-xs text-slate-500 font-medium">
              Fill the details below to claim your free setup & demo
            </p>
          </div>
          <span className="inline-flex items-center rounded-full bg-emerald-50 border border-emerald-200/80 px-2.5 py-0.5 text-[10.5px] font-bold text-emerald-800">
            100% Free
          </span>
        </div>

        {/* Form Body */}
        <form onSubmit={submit} className="space-y-3.5 sm:space-y-4">
          {/* Your Name */}
          <div>
            <label className="block text-xs font-bold text-[#0F1B33]">
              Your Name <span className="text-red-500">*</span>
            </label>
            <input
              required
              minLength={2}
              maxLength={120}
              autoComplete="name"
              placeholder="Enter your full name"
              value={form.name}
              onChange={(e) => update("name", e.target.value)}
              className={inputClass}
            />
          </div>

          {/* Mobile Number */}
          <div>
            <label className="block text-xs font-bold text-[#0F1B33]">
              Mobile Number <span className="text-red-500">*</span>
            </label>
            <input
              required
              inputMode="numeric"
              pattern="[6-9][0-9]{9}"
              minLength={10}
              maxLength={10}
              autoComplete="tel"
              placeholder="Enter 10-digit mobile number"
              value={form.mobile}
              onChange={(e) => update("mobile", e.target.value.replace(/\D/g, "").slice(0, 10))}
              className={inputClass}
            />
            <span className="mt-1 block text-[10px] sm:text-[11px] font-medium text-slate-400">
              We will call/WhatsApp you for demo
            </span>
          </div>

          {/* Plant Type - Selectable Pills */}
          <div>
            <label className="block text-xs font-bold text-[#0F1B33] mb-1.5">
              Plant Type <span className="text-red-500">*</span>
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
              {plantTypes.map((type) => {
                const isSelected = form.plantType === type;
                return (
                  <button
                    key={type}
                    type="button"
                    onClick={() => update("plantType", type)}
                    className={`rounded-lg border px-2.5 py-2 text-center text-[11px] sm:text-xs font-bold transition-all ${isSelected
                        ? "border-[#E9500E] bg-[#FFF4EE] text-[#E9500E] shadow-xs"
                        : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50"
                      }`}
                  >
                    {type}
                  </button>
                );
              })}
            </div>
          </div>

          {/* City / District */}
          <div>
            <label className="block text-xs font-bold text-[#0F1B33]">
              City / District <span className="text-red-500">*</span>
            </label>
            <input
              required
              maxLength={120}
              autoComplete="address-level2"
              placeholder="Enter city or district"
              value={form.cityDistrict}
              onChange={(e) => update("cityDistrict", e.target.value)}
              className={inputClass}
            />
          </div>

          {/* How do you manage your plant today? */}
          <div>
            <label className="block text-xs font-bold text-[#0F1B33]">
              How do you manage your plant today? <span className="text-red-500">*</span>
            </label>
            <div className="relative mt-1">
              <select
                required
                value={form.currentManagement}
                onChange={(e) => update("currentManagement", e.target.value)}
                className={`${inputClass} mt-0 appearance-none bg-none pr-9 cursor-pointer ${!form.currentManagement ? "text-slate-400 font-normal" : "text-slate-900 font-medium"
                  }`}
              >
                <option value="" disabled hidden>
                  Select an option
                </option>
                {managementOptions.map((opt) => (
                  <option key={opt} value={opt} className="text-slate-900 font-normal">
                    {opt}
                  </option>
                ))}
              </select>
              <div className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400">
                <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
                </svg>
              </div>
            </div>
          </div>

          {error ? (
            <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-2.5 text-xs font-medium text-red-700">
              {error}
            </p>
          ) : null}

          {/* Big Orange CTA Button */}
          <button
            disabled={pending}
            type="submit"
            className="mt-4 sm:mt-5 inline-flex min-h-[48px] sm:min-h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#FF661A] to-[#E9500E] px-5 text-sm sm:text-base font-extrabold text-white shadow-[0_10px_25px_rgba(233,80,14,0.28)] transition-all hover:from-[#E9500E] hover:to-[#D9470A] hover:shadow-[0_12px_28px_rgba(233,80,14,0.38)] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
          >
            {pending ? (
              "Reserving Your Slot..."
            ) : (
              <>
                <span>Claim My Free BrickOps Slot</span>
                <ArrowRight className="h-5 w-5" />
              </>
            )}
          </button>

          {/* Verification / Security note */}
          <div className="mt-2.5 flex items-center justify-center gap-1.5 text-center text-xs font-semibold text-slate-600">
            <ShieldCheck className="h-4 w-4 text-emerald-600 flex-none" />
            <span className="text-[11px] sm:text-xs">For verified brick/block manufacturing businesses only.</span>
          </div>
        </form>
      </div>
    </div>
  );
}

const inputClass =
  "mt-1 min-h-[42px] sm:min-h-[44px] h-[42px] sm:h-[44px] w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 py-2 text-xs sm:text-sm text-slate-900 outline-none transition-all placeholder:text-slate-400 placeholder:font-normal hover:border-slate-300 focus:border-[#E9500E] focus:bg-white focus:ring-4 focus:ring-[#E9500E]/10";
