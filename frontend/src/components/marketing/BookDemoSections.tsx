"use client";

import {
  Award,
  CheckCircle2,
  Cloud,
  Gift,
  Headphones,
  Languages,
  Lock,
  MessageCircle,
  Phone,
  Shield,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Users,
  XCircle,
  Zap
} from "lucide-react";
import { siteConfig } from "@/lib/seo/site";

export function BookDemoSections() {
  return (
    <div className="mt-10 sm:mt-14 space-y-8 sm:space-y-10">
      {/* 1. PROCESS & URGENCY ROW */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-[1.5fr_1fr] lg:gap-6">
        {/* Left: What Happens Next? */}
        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 sm:p-6 shadow-[0_4px_20px_rgba(15,27,51,0.03)]">
          <h2 className="text-sm sm:text-base font-extrabold text-[#0F1B33]">
            What Happens Next?
          </h2>
          <div className="mt-4 grid grid-cols-1 sm:grid-cols-4 gap-3 relative">
            {steps.map((step) => (
              <div
                key={step.title}
                className="flex flex-col items-center text-center p-2 rounded-xl bg-[#FBFBFA] border border-slate-100 sm:border-0 sm:bg-transparent"
              >
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-50 text-emerald-700 ring-4 ring-emerald-100/60 font-bold text-sm shadow-xs">
                  <step.icon className="h-5 w-5" />
                </span>
                <p className="mt-2.5 text-[11px] sm:text-xs font-bold text-[#0F1B33] leading-snug">
                  {step.title}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* Right: Slots Urgency Card */}
        <div className="rounded-2xl border border-amber-200 bg-gradient-to-br from-[#FFFBEB] via-[#FEF3C7]/40 to-[#FFFBEB] p-5 sm:p-6 shadow-[0_4px_20px_rgba(245,158,11,0.08)] flex items-center gap-4">
          <div className="flex h-14 w-14 flex-none items-center justify-center rounded-2xl bg-amber-400 text-amber-950 shadow-md ring-4 ring-amber-200/60">
            <Award className="h-7 w-7" />
          </div>
          <div>
            <p className="text-base sm:text-lg font-black text-[#0F1B33] leading-tight">
              Only <span className="text-[#E9500E] font-black text-xl">63 of 100</span> Founding Plant Slots Remaining!
            </p>
            <p className="mt-1 text-xs font-semibold text-slate-600">
              Once filled, standard paid plans will apply.
            </p>
          </div>
        </div>
      </section>

      {/* 2. 3-COLUMN MATRIX & PROOF */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-3 items-stretch">
        {/* Column 1: Without BrickOps vs With BrickOps */}
        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-5 shadow-[0_4px_20px_rgba(15,27,51,0.03)] flex flex-col justify-between h-full">
          <div>
            <h2 className="text-center text-sm font-extrabold text-[#0F1B33] border-b border-slate-100 pb-3">
              Without BrickOps <span className="text-slate-400 font-normal">vs</span> With BrickOps
            </h2>

            <div className="mt-3.5 grid grid-cols-2 gap-2 relative">
              {/* VS Badge */}
              <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-10 hidden sm:flex h-6 w-6 items-center justify-center rounded-full bg-[#0F1B33] text-[9px] font-black text-white shadow-md">
                VS
              </div>

              {/* Without Side (Red) */}
              <div className="rounded-xl bg-red-50/70 border border-red-100 p-2.5 space-y-2">
                <span className="block text-[9px] font-black uppercase tracking-wider text-red-700 text-center">
                  WITHOUT BRICKOPS
                </span>
                <ul className="space-y-1.5 text-[10px] sm:text-[11px] font-medium text-slate-700">
                  {withoutPoints.map((pt) => (
                    <li key={pt} className="flex items-start gap-1.5 leading-tight">
                      <XCircle className="h-3.5 w-3.5 text-red-500 flex-none mt-0.5" />
                      <span>{pt}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* With Side (Green) */}
              <div className="rounded-xl bg-emerald-50/70 border border-emerald-100 p-2.5 space-y-2">
                <span className="block text-[9px] font-black uppercase tracking-wider text-emerald-800 text-center">
                  WITH BRICKOPS
                </span>
                <ul className="space-y-1.5 text-[10px] sm:text-[11px] font-bold text-slate-900">
                  {withPoints.map((pt) => (
                    <li key={pt} className="flex items-start gap-1.5 leading-tight">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 flex-none mt-0.5" />
                      <span>{pt}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>

          <div className="mt-3.5 pt-3 border-t border-slate-100 text-center">
            <p className="text-[11px] font-bold text-slate-500">
              💡 100% replacement for messy manual registers.
            </p>
          </div>
        </div>

        {/* Column 2: Already Running in Real Plants */}
        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-5 shadow-[0_4px_20px_rgba(15,27,51,0.03)] flex flex-col justify-between h-full">
          <div>
            <h2 className="text-center text-sm font-extrabold text-[#0F1B33] border-b border-slate-100 pb-3">
              Already Running in Real Plants
            </h2>

            {/* Testimonial Quote */}
            <div className="mt-3.5 rounded-xl bg-slate-50 border border-slate-100 p-3.5">
              <div className="flex items-start gap-3">
                {/* MJ Fly Ash Bricks Avatar */}
                <div className="h-11 w-11 flex-none rounded-full bg-gradient-to-br from-amber-500 to-orange-600 flex items-center justify-center text-white font-black text-sm shadow-sm ring-2 ring-orange-200 mt-0.5">
                  MJ
                </div>
                <div className="min-w-0">
                  <p className="text-xs sm:text-sm font-bold text-slate-800 italic leading-relaxed">
                    &ldquo;BrickOps se ab hume daily production, stock aur udhaari ka clear pata rehta hai. Bahut madad mil rahi hai.&rdquo;
                  </p>
                  <p className="mt-2 text-xs font-black text-[#0F1B33]">MJ Fly Ash Bricks</p>
                  <p className="text-[10px] font-semibold text-slate-500">Fly Ash Brick Manufacturer, Singrauli</p>
                </div>
              </div>
            </div>
          </div>

          {/* 3 Proof Stats */}
          <div className="mt-3.5 grid grid-cols-3 gap-2 border-t border-slate-100 pt-3 text-center">
            <div>
              <p className="text-base sm:text-lg font-black text-emerald-700 leading-none">28</p>
              <p className="mt-1 text-[9px] sm:text-[10px] font-semibold text-slate-500">Days Using BrickOps</p>
            </div>
            <div className="border-x border-slate-100">
              <p className="text-base sm:text-lg font-black text-[#0F1B33] leading-none">850+</p>
              <p className="mt-1 text-[9px] sm:text-[10px] font-semibold text-slate-500">Transactions Entered</p>
            </div>
            <div>
              <p className="text-base sm:text-lg font-black text-[#E9500E] leading-none">100%</p>
              <p className="mt-1 text-[9px] sm:text-[10px] font-semibold text-slate-500">Daily Business Visibility</p>
            </div>
          </div>
        </div>

        {/* Column 3: Why BrickOps? */}
        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-5 shadow-[0_4px_20px_rgba(15,27,51,0.03)] flex flex-col justify-between h-full">
          <div>
            <h2 className="text-center text-sm font-extrabold text-[#0F1B33] border-b border-slate-100 pb-3">
              Why BrickOps?
            </h2>

            <div className="mt-3.5 space-y-2.5">
              {usps.map((usp) => (
                <div
                  key={usp.title}
                  className="flex items-start gap-3 rounded-xl border border-slate-100 bg-slate-50/80 p-2.5 transition-all hover:bg-slate-100/80 hover:border-slate-200"
                >
                  <span className={`flex h-8.5 w-8.5 flex-none items-center justify-center rounded-lg shadow-2xs ${usp.tone}`}>
                    <usp.icon className="h-4.5 w-4.5" />
                  </span>
                  <div className="min-w-0">
                    <h3 className="text-xs font-bold text-[#0F1B33] leading-tight">{usp.title}</h3>
                    <p className="mt-0.5 text-[11px] text-slate-500 leading-snug">{usp.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Bottom Security / Trust Badge to fill card evenly */}
          <div className="mt-3.5 pt-3 border-t border-slate-100 flex items-center justify-between text-[11px] font-bold text-slate-700 bg-[#FAF9F6] rounded-xl px-3 py-2 border border-slate-200/60">
            <div className="flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4 text-emerald-600 flex-none" />
              <span>Cloud Encrypted Data</span>
            </div>
            <span className="text-[9px] font-black text-emerald-800 bg-emerald-100/90 px-2 py-0.5 rounded-full">
              100% Private
            </span>
          </div>
        </div>
      </section>

      {/* 3. FOUNDING 100 OFFER BANNER */}
      <section className="rounded-2xl border border-amber-200/90 bg-gradient-to-r from-[#FFF8EE] via-[#FFF3E0] to-[#FFF8EE] p-5 sm:p-6 shadow-[0_6px_25px_rgba(233,80,14,0.06)]">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.3fr_1fr] lg:items-center">
          <div className="flex items-start gap-3.5 sm:gap-4">
            <div className="flex h-12 w-12 flex-none items-center justify-center rounded-2xl bg-[#E9500E] text-white shadow-md">
              <Gift className="h-6 w-6" />
            </div>
            <div>
              <span className="text-[10px] sm:text-[11px] font-black uppercase tracking-wider text-[#E9500E]">
                FOUNDING 100 PLANTS OFFER
              </span>
              <h3 className="mt-0.5 text-base sm:text-xl font-black text-[#0F1B33]">
                BrickOps is FREE for the First 100 Plants!
              </h3>
              <p className="mt-1 text-xs sm:text-sm font-medium text-slate-600">
                Claim your slot now and digitize your brick plant — 100% FREE.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center text-xs font-bold text-slate-800">
            <div className="rounded-xl bg-white/80 p-2 border border-orange-100 shadow-2xs">
              <Gift className="mx-auto h-4 w-4 text-[#E9500E]" />
              <span className="mt-1 block text-[10px] sm:text-[11px]">FREE Setup</span>
            </div>
            <div className="rounded-xl bg-white/80 p-2 border border-orange-100 shadow-2xs">
              <Sparkles className="mx-auto h-4 w-4 text-amber-600" />
              <span className="mt-1 block text-[10px] sm:text-[11px]">FREE Training</span>
            </div>
            <div className="rounded-xl bg-white/80 p-2 border border-orange-100 shadow-2xs">
              <Headphones className="mx-auto h-4 w-4 text-blue-600" />
              <span className="mt-1 block text-[10px] sm:text-[11px]">FREE Support</span>
            </div>
            <div className="rounded-xl bg-white/80 p-2 border border-orange-100 shadow-2xs">
              <Shield className="mx-auto h-4 w-4 text-emerald-600" />
              <span className="mt-1 block text-[10px] sm:text-[11px]">No Hidden Charges</span>
            </div>
          </div>
        </div>
      </section>

      {/* 4. FOOTER CONTACT BAR */}
      <section className="rounded-2xl bg-[#0F1B33] p-4 sm:p-5 text-white shadow-xl">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
          {/* WhatsApp Action */}
          <a
            href={siteConfig.whatsappHref}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-3 transition-opacity hover:opacity-90 w-full sm:w-auto justify-center sm:justify-start"
          >
            <div className="flex h-11 w-11 flex-none items-center justify-center rounded-xl bg-emerald-500 text-white shadow-md">
              <MessageCircle className="h-6 w-6" />
            </div>
            <div>
              <p className="text-xs font-black uppercase tracking-wider text-emerald-400">Prefer WhatsApp?</p>
              <p className="text-xs sm:text-sm font-semibold text-slate-200">Chat with our team and get demo now.</p>
            </div>
          </a>

          {/* Divider */}
          <div className="hidden sm:block h-8 w-px bg-slate-700" />

          {/* Call Action */}
          <a
            href={siteConfig.supportPhoneHref}
            className="flex items-center gap-3 transition-opacity hover:opacity-90 w-full sm:w-auto justify-center sm:justify-end"
          >
            <div className="flex h-11 w-11 flex-none items-center justify-center rounded-xl bg-slate-800 text-white shadow-md border border-slate-700">
              <Phone className="h-5 w-5 text-amber-400" />
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-400">Or Call Us</p>
              <p className="text-sm sm:text-base font-black tracking-wide text-white">{siteConfig.supportPhone}</p>
            </div>
          </a>
        </div>
      </section>
    </div>
  );
}

const steps = [
  {
    title: "1. We contact you on WhatsApp / call",
    icon: MessageCircle
  },
  {
    title: "2. We understand your plant in 5 mins",
    icon: Users
  },
  {
    title: "3. See a personalized 15–20 min demo",
    icon: Smartphone
  },
  {
    title: "4. If interested, we activate your FREE account",
    icon: CheckCircle2
  }
];

const withoutPoints = [
  "Registers & notebooks har jagah",
  "Stock clear nahi hota",
  "Udhaari ka pata nahi rehta",
  "Staff se baar baar poochna padta hai",
  "Expenses time par track nahi hote",
  "Profit ka pata mahine ke end me chalta"
];

const withPoints = [
  "Sab kuch ek app me",
  "Live stock pata chalta hai",
  "Customer outstanding clear",
  "Owner dashboard — anytime, anywhere",
  "Expenses daily track hote hain",
  "Roz ka profit pocket me"
];

const usps = [
  {
    title: "Mobile Friendly",
    desc: "Manage plant from anywhere directly on your smartphone.",
    icon: Smartphone,
    tone: "bg-orange-50 text-[#E9500E]"
  },
  {
    title: "Hindi + English Support",
    desc: "Easy for you and your team to understand and operate daily.",
    icon: Languages,
    tone: "bg-emerald-50 text-emerald-700"
  },
  {
    title: "Cloud Based",
    desc: "Safe data, automatic backups, always available 24x7.",
    icon: Cloud,
    tone: "bg-blue-50 text-blue-700"
  },
  {
    title: "Made for Indian Brick Plants",
    desc: "Understand your real workflow: raw material to dispatch.",
    icon: Award,
    tone: "bg-purple-50 text-purple-700"
  }
];
