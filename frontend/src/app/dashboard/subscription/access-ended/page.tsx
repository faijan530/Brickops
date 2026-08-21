"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, ShieldCheck } from "lucide-react";
import { getMySubscription } from "@/modules/subscription/api";

export default function SubscriptionAccessEndedPage() {
  const subscription = useQuery({
    queryKey: ["subscription", "me"],
    queryFn: getMySubscription,
    staleTime: 15_000,
    retry: 1
  });

  if (subscription.isLoading) {
    return <div className="mx-auto max-w-3xl rounded-3xl border border-slate-200 bg-white p-8 text-sm text-slate-500 shadow-sm">Checking subscription access…</div>;
  }

  const value = subscription.data;
  return (
    <div className="mx-auto max-w-3xl pb-12">
      <section className="overflow-hidden rounded-[32px] border border-orange-200 bg-[radial-gradient(circle_at_90%_10%,rgba(233,80,14,0.14),transparent_34%),linear-gradient(135deg,#fff7ed_0%,#fff_65%)] p-6 shadow-[0_22px_70px_rgba(15,23,42,0.08)] sm:p-9">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-orange-100 text-orange-700"><AlertTriangle className="h-6 w-6" /></div>
        <p className="mt-5 text-xs font-extrabold uppercase tracking-[0.16em] text-orange-700">Subscription access required</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-950">BrickOps operational access is currently unavailable</h1>
        <p className="mt-4 text-sm leading-7 text-slate-600">
          {value?.trialEndsAt ? `The ${value.plan.name} trial ended on ${formatDate(value.trialEndsAt)}. ` : ""}
          Only the account Owner can activate or change the BrickOps subscription. Your plant data remains preserved; normal operational screens stay locked until the account has an active plan.
        </p>

        <div className="mt-6 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm leading-6 text-emerald-900">
          <div className="flex items-start gap-3"><ShieldCheck className="mt-0.5 h-5 w-5 flex-none" /><span>No operational data is deleted when a trial or paid subscription ends.</span></div>
        </div>

        <div className="mt-7 flex flex-col gap-3 sm:flex-row">
          <Link href="/contact?intent=subscription" className="inline-flex min-h-12 items-center justify-center rounded-2xl bg-[#E9500E] px-6 text-sm font-bold text-white hover:bg-orange-700">Contact BrickOps Support</Link>
          <Link href="/" className="inline-flex min-h-12 items-center justify-center rounded-2xl border border-slate-300 bg-white px-6 text-sm font-bold text-slate-800 hover:bg-slate-50">BrickOps Home</Link>
        </div>
      </section>
    </div>
  );
}

function formatDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "the configured end time" : date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}
