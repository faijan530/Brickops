"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Check } from "lucide-react";
import { fetchPublicPlans, type PublicPlan } from "@/modules/marketing/public-api";

const featureLabels: Record<string, string> = {
  advancedReports: "Advanced reports",
  exports: "Report exports",
  offlinePwa: "Offline/PWA capability when released",
  notifications: "Notifications when released",
  transport: "Transport capability when released"
};

export function PublicPricing({ preview = false }: { preview?: boolean }) {
  const [plans, setPlans] = useState<PublicPlan[]>([]);
  const [state, setState] = useState<"loading" | "ready" | "fallback">("loading");

  useEffect(() => {
    let active = true;
    fetchPublicPlans()
      .then((rows) => {
        if (!active) return;
        const safeRows = rows.filter((plan) => plan.code !== "LEGACY");
        setPlans(preview ? safeRows.slice(0, 3) : safeRows);
        setState(safeRows.length ? "ready" : "fallback");
      })
      .catch(() => active && setState("fallback"));
    return () => { active = false; };
  }, [preview]);

  if (state === "loading") {
    return <div aria-label="Loading pricing" className="grid gap-4 md:grid-cols-3">{[1, 2, 3].map((item) => <div key={item} className="h-72 animate-pulse rounded-3xl border border-slate-200 bg-slate-100" />)}</div>;
  }

  if (state === "fallback") {
    return (
      <div className="rounded-3xl border border-orange-200 bg-orange-50 p-6 sm:p-8">
        <p className="text-sm font-bold uppercase tracking-[0.16em] text-orange-700">Plan guidance</p>
        <h3 className="mt-2 text-2xl font-bold text-slate-950">Pricing is configured around your plant and operating requirements</h3>
        <p className="mt-3 max-w-3xl text-base leading-7 text-slate-600">Public plan pricing is not currently published from the billing system. We can show the relevant plan, plant limits and enabled capabilities during a demo without exposing internal billing configuration.</p>
        <div className="mt-5 flex flex-wrap gap-3">
          <Link href="/book-demo" className="inline-flex min-h-11 items-center rounded-xl bg-[#E9500E] px-5 text-sm font-semibold text-white">Book a Free Demo</Link>
          <Link href="/contact" className="inline-flex min-h-11 items-center rounded-xl border border-slate-300 bg-white px-5 text-sm font-semibold text-slate-800">Discuss Pricing</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
      {plans.map((plan) => {
        const enabled = Object.entries(plan.features).filter(([, value]) => value === true).map(([key]) => featureLabels[key] ?? key);
        return (
          <article key={plan.id} className="flex rounded-3xl border border-slate-200 bg-white p-6 shadow-[0_18px_50px_rgba(15,23,42,0.06)]">
            <div className="flex w-full flex-col">
              <p className="text-sm font-bold uppercase tracking-[0.15em] text-orange-700">{plan.name}</p>
              <p className="mt-4 text-4xl font-bold tracking-tight text-slate-950">{new Intl.NumberFormat("en-IN", { style: "currency", currency: plan.currency, maximumFractionDigits: 0 }).format(plan.price)}</p>
              <p className="mt-1 text-sm text-slate-500">{plan.billingCycle === "MONTHLY" ? "per month" : plan.billingCycle === "YEARLY" ? "per year" : "custom billing cycle"}</p>
              <div className="mt-5 grid grid-cols-2 gap-2 text-sm text-slate-600">
                <span>Plants: <strong>{plan.maxPlants ?? "Unlimited"}</strong></span>
                <span>Users: <strong>{plan.maxUsers ?? "Unlimited"}</strong></span>
                {plan.trialDays > 0 ? <span className="col-span-2">Trial: <strong>{plan.trialDays} days</strong></span> : null}
              </div>
              {enabled.length ? <ul className="mt-5 space-y-2 text-sm text-slate-600">{enabled.map((feature) => <li key={feature} className="flex gap-2"><Check className="mt-0.5 h-4 w-4 flex-none text-emerald-600" /><span>{feature}</span></li>)}</ul> : null}
              <Link href="/book-demo" className="mt-6 inline-flex min-h-11 items-center justify-center rounded-xl bg-slate-950 px-5 text-sm font-semibold text-white">Discuss this plan</Link>
            </div>
          </article>
        );
      })}
    </div>
  );
}
