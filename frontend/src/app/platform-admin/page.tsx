"use client";

import Link from "next/link";
import {
  Activity,
  Building2,
  CreditCard,
  IndianRupee,
  RefreshCw,
  ShieldAlert,
  TimerReset,
  WalletCards
} from "lucide-react";
import { useEffect, useState } from "react";
import { getPlatformDashboard, type PlatformDashboard } from "@/modules/platform-admin/api";
import { getErrorMessage } from "@/utils/error";

export default function PlatformAdminDashboardPage() {
  const [data, setData] = useState<PlatformDashboard | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    try {
      setLoading(true);
      setError(null);
      setData(await getPlatformDashboard());
    } catch (err) {
      setError(getErrorMessage(err, "Unable to load platform dashboard."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void load(); }, []);

  if (error && !data) return <ErrorCard message={error} onRetry={() => void load()} />;
  if (loading && !data) return <Loading />;
  if (!data) return null;

  const attention = data.billingHealth.failedWebhookEvents + data.billingHealth.pendingCheckouts + data.billingHealth.openPlanChanges;
  const cards = [
    { label: "Active tenants", value: data.tenants.active, note: `${data.tenants.total} total`, icon: Building2, tone: "normal" as const },
    { label: "Active subscriptions", value: data.subscriptions.ACTIVE ?? 0, note: `${data.subscriptions.TRIAL ?? 0} legacy trials`, icon: CreditCard, tone: "normal" as const },
    { label: "Provider mandates", value: data.billingHealth.activeProviderSubscriptions, note: "Active / authenticated", icon: WalletCards, tone: "normal" as const },
    { label: "Revenue (MTD)", value: money(data.confirmedRevenueThisMonth), note: `${data.confirmedPaymentsThisMonth} confirmed payments`, icon: IndianRupee, tone: "success" as const },
    { label: "Billing attention", value: attention, note: `${data.billingHealth.failedWebhookEvents} failed webhooks`, icon: ShieldAlert, tone: attention > 0 ? "danger" as const : "normal" as const }
  ];

  return (
    <div className="space-y-7">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <Header title="Platform overview" subtitle="Commercial health, subscription state and provider exceptions without exposing tenant operational ledgers." />
        <button type="button" onClick={() => void load()} disabled={loading} className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 disabled:opacity-60">
          <RefreshCw className={`mr-2 h-4 w-4 ${loading ? "animate-spin" : ""}`} />Refresh
        </button>
      </div>

      {error ? <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">{error}</div> : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {cards.map(({ icon: Icon, tone, ...card }) => (
          <div key={card.label} className={`rounded-2xl border bg-white p-5 shadow-sm ${tone === "danger" ? "border-red-200" : tone === "success" ? "border-emerald-200" : "border-slate-200"}`}>
            <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${tone === "danger" ? "bg-red-50 text-red-600" : tone === "success" ? "bg-emerald-50 text-emerald-700" : "bg-orange-50 text-orange-600"}`}><Icon className="h-5 w-5" /></div>
            <p className="mt-4 text-sm text-slate-500">{card.label}</p>
            <p className="mt-1 text-2xl font-bold text-slate-950">{card.value}</p>
            <p className="mt-1 text-xs text-slate-400">{card.note}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.1fr_0.9fr]">
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-center gap-2"><Activity className="h-5 w-5 text-orange-600" /><h2 className="font-bold text-slate-950">Self-serve billing health</h2></div>
          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            <Health label="Pending checkout" value={data.billingHealth.pendingCheckouts} note="Created / authorization / confirmation pending" />
            <Health label="Open plan changes" value={data.billingHealth.openPlanChanges} note="Provider-pending or scheduled changes" />
            <Health label="Failed webhook events" value={data.billingHealth.failedWebhookEvents} note="Requires reconciliation attention" danger={data.billingHealth.failedWebhookEvents > 0} />
            <Health label="Suspended / expired" value={(data.subscriptions.SUSPENDED ?? 0) + (data.subscriptions.EXPIRED ?? 0)} note="Entitlement attention" danger={(data.subscriptions.SUSPENDED ?? 0) + (data.subscriptions.EXPIRED ?? 0) > 0} />
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-center gap-2"><IndianRupee className="h-5 w-5 text-emerald-700" /><h2 className="font-bold text-slate-950">Revenue evidence this month</h2></div>
          <div className="mt-5 space-y-4">
            <RevenueLine label="Self-serve provider payments" amount={data.revenueBreakdown.selfServe} count={data.revenueBreakdown.selfServePayments} />
            <RevenueLine label="Exceptional / offline evidence" amount={data.revenueBreakdown.exceptionalManual} count={data.revenueBreakdown.exceptionalManualPayments} muted />
            <div className="border-t border-slate-100 pt-4"><RevenueLine label="Total confirmed" amount={data.confirmedRevenueThisMonth} count={data.confirmedPaymentsThisMonth} strong /></div>
          </div>
        </section>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Link href="/platform-admin/tenants" className="rounded-2xl border border-slate-200 bg-white p-6 transition hover:border-orange-300 hover:shadow-sm"><h2 className="font-semibold text-slate-950">Tenant & billing oversight</h2><p className="mt-1 text-sm leading-6 text-slate-500">Inspect internal subscription state, provider mandate, checkout history, invoices, receipts and scheduled changes.</p></Link>
        <Link href="/platform-admin/plans" className="rounded-2xl border border-slate-200 bg-white p-6 transition hover:border-orange-300 hover:shadow-sm"><h2 className="font-semibold text-slate-950">SaaS plans</h2><p className="mt-1 text-sm leading-6 text-slate-500">Manage plan metadata and public visibility. Historical self-serve price meaning remains versioned.</p></Link>
      </div>

      {data.trialsExpiringIn7Days > 0 ? <div className="flex gap-3 rounded-2xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-800"><TimerReset className="mt-0.5 h-5 w-5 flex-none" /><span>{data.trialsExpiringIn7Days} legacy trial subscription{data.trialsExpiringIn7Days === 1 ? "" : "s"} expire within 7 days. New registrations use FREE rather than trial-only onboarding.</span></div> : null}
    </div>
  );
}

function Header({ title, subtitle }: { title: string; subtitle: string }) { return <div><h1 className="text-2xl font-bold text-slate-950 sm:text-3xl">{title}</h1><p className="mt-1 max-w-3xl text-sm leading-6 text-slate-500">{subtitle}</p></div>; }
function Health({ label, value, note, danger = false }: { label: string; value: number; note: string; danger?: boolean }) { return <div className={`rounded-xl border p-4 ${danger ? "border-red-200 bg-red-50" : "border-slate-100 bg-slate-50"}`}><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p><p className={`mt-1 text-2xl font-bold ${danger ? "text-red-700" : "text-slate-950"}`}>{value}</p><p className="mt-1 text-xs leading-5 text-slate-500">{note}</p></div>; }
function RevenueLine({ label, amount, count, strong = false, muted = false }: { label: string; amount: number; count: number; strong?: boolean; muted?: boolean }) { return <div className="flex items-center justify-between gap-4"><div><p className={`${strong ? "font-bold text-slate-950" : muted ? "text-sm text-slate-500" : "text-sm font-semibold text-slate-800"}`}>{label}</p><p className="mt-0.5 text-xs text-slate-400">{count} payment{count === 1 ? "" : "s"}</p></div><p className={`${strong ? "text-xl font-bold text-slate-950" : "font-bold text-slate-900"}`}>{money(amount)}</p></div>; }
function money(value: number) { return `₹${new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 }).format(value)}`; }
function Loading() { return <div className="space-y-5"><div className="h-16 animate-pulse rounded-2xl bg-slate-200" /><div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">{[1,2,3,4,5].map((item) => <div key={item} className="h-40 animate-pulse rounded-2xl bg-slate-200" />)}</div></div>; }
function ErrorCard({ message, onRetry }: { message: string; onRetry: () => void }) { return <div className="rounded-2xl border border-red-200 bg-red-50 p-5 text-red-700"><p>{message}</p><button type="button" onClick={onRetry} className="mt-4 rounded-xl bg-red-700 px-4 py-2 text-sm font-semibold text-white">Retry</button></div>; }
