"use client";

import Link from "next/link";
import { Building2, CreditCard, IndianRupee, ShieldAlert, TimerReset } from "lucide-react";
import { useEffect, useState } from "react";
import { getPlatformDashboard, type PlatformDashboard } from "@/modules/platform-admin/api";
import { getErrorMessage } from "@/utils/error";

export default function PlatformAdminDashboardPage() {
  const [data, setData] = useState<PlatformDashboard | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { void getPlatformDashboard().then(setData).catch((err) => setError(getErrorMessage(err, "Unable to load platform dashboard."))); }, []);
  if (error) return <ErrorCard message={error} />;
  if (!data) return <Loading />;
  const cards = [
    { label: "Active tenants", value: data.tenants.active, note: `${data.tenants.total} total`, icon: Building2 },
    { label: "Active subscriptions", value: data.subscriptions.ACTIVE ?? 0, note: `${data.subscriptions.TRIAL ?? 0} trials`, icon: CreditCard },
    { label: "Trials expiring (7d)", value: data.trialsExpiringIn7Days, note: "Needs follow-up", icon: TimerReset },
    { label: "Confirmed revenue (MTD)", value: `₹${new Intl.NumberFormat("en-IN").format(data.confirmedRevenueThisMonth)}`, note: `${data.confirmedPaymentsThisMonth} payments`, icon: IndianRupee },
    { label: "Suspended / expired", value: (data.subscriptions.SUSPENDED ?? 0) + (data.subscriptions.EXPIRED ?? 0), note: "Billing attention", icon: ShieldAlert }
  ];
  return <div className="space-y-6"><Header title="Platform overview" subtitle="Tenant, subscription and SaaS billing health without tenant operational ledgers." /><div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">{cards.map(({ icon: Icon, ...card }) => <div key={card.label} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><Icon className="h-5 w-5 text-orange-600" /><p className="mt-4 text-sm text-slate-500">{card.label}</p><p className="mt-1 text-2xl font-bold">{card.value}</p><p className="mt-1 text-xs text-slate-400">{card.note}</p></div>)}</div><div className="grid gap-4 md:grid-cols-2"><Link href="/platform-admin/tenants" className="rounded-2xl border border-slate-200 bg-white p-6 hover:border-orange-300"><h2 className="font-semibold">Tenant operations</h2><p className="mt-1 text-sm text-slate-500">Search tenants, inspect subscription history and handle billing lifecycle actions.</p></Link><Link href="/platform-admin/plans" className="rounded-2xl border border-slate-200 bg-white p-6 hover:border-orange-300"><h2 className="font-semibold">SaaS plans</h2><p className="mt-1 text-sm text-slate-500">Manage price, limits, features and public visibility.</p></Link></div></div>;
}

function Header({ title, subtitle }: { title: string; subtitle: string }) { return <div><h1 className="text-2xl font-bold sm:text-3xl">{title}</h1><p className="mt-1 text-sm text-slate-500">{subtitle}</p></div>; }
function Loading() { return <div className="grid gap-4 sm:grid-cols-2"><div className="h-36 animate-pulse rounded-2xl bg-slate-200" /><div className="h-36 animate-pulse rounded-2xl bg-slate-200" /></div>; }
function ErrorCard({ message }: { message: string }) { return <div className="rounded-2xl border border-red-200 bg-red-50 p-5 text-red-700">{message}</div>; }
