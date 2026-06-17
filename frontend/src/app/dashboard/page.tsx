"use client";

import Link from "next/link";
import type { ComponentType } from "react";
import { AlertTriangle, Boxes, ClipboardPlus, Factory, IndianRupee, PackagePlus, Receipt, ShoppingCart, Wallet } from "lucide-react";
import { useDashboardLayoutContext } from "@/components/dashboard/layout";
import { useDashboardAlerts, useDashboardSummary } from "@/modules/dashboard/hooks";

const quickActions = [
  { title: "Record Production", href: "/dashboard/production/entry", icon: Factory },
  { title: "New Sale", href: "/dashboard/sales/new", icon: ShoppingCart },
  { title: "Record Purchase", href: "/dashboard/material-purchases", icon: PackagePlus },
  { title: "Customer Payment", href: "/dashboard/customers", icon: IndianRupee },
  { title: "Add Expense", href: "/dashboard/expenses/new", icon: Receipt },
  { title: "Adjust Stock", href: "/dashboard/material-adjustments", icon: Boxes }
] as const;

export default function DashboardPage() {
  const { activePlant } = useDashboardLayoutContext();
  const summaryQuery = useDashboardSummary({ plantId: activePlant?.id });
  const alertsQuery = useDashboardAlerts({ plantId: activePlant?.id, unresolvedOnly: true });

  const summary = summaryQuery.data;
  const alerts = (alertsQuery.data?.rows ?? []).slice(0, 3);

  const cards = [
    {
      title: "Today's Production",
      value: formatQuantity(summary?.todayProduction.quantity),
      suffix: "pcs",
      note: `${summary?.todayProduction.count ?? 0} entries`,
      icon: Factory,
      tone: "success" as const
    },
    {
      title: "Today's Sales",
      value: formatCurrency(summary?.todaySales.amount),
      note: `${summary?.todaySales.count ?? 0} invoices`,
      icon: ShoppingCart,
      tone: "default" as const
    },
    {
      title: "Today's Collection",
      value: formatCurrency(undefined),
      note: "Unavailable in current dashboard data",
      icon: IndianRupee,
      tone: "success" as const
    },
    {
      title: "Finished Stock",
      value: formatCount(0),
      suffix: "pcs",
      note: "Unavailable in current dashboard data",
      icon: Boxes,
      tone: "default" as const
    },
    {
      title: "Customer Due",
      value: formatCurrency(summary?.customerOutstanding),
      note: `${summary?.todaySales.dueAmount ? `${formatCurrency(summary.todaySales.dueAmount)} due from today's sales` : "Outstanding balance"}`,
      icon: Wallet,
      tone: "danger" as const
    },
    {
      title: "Vendor Due",
      value: formatCurrency(summary?.vendorPayable),
      note: "Outstanding payable",
      icon: ClipboardPlus,
      tone: "danger" as const
    }
  ];

  return (
    <div className="space-y-5">
      {(summaryQuery.isCachedFallback || alertsQuery.isCachedFallback) ? (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          Offline mode: showing cached dashboard data where live data is unavailable.
        </div>
      ) : null}

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {cards.map((card) => (
          <KpiCard key={card.title} {...card} />
        ))}
      </section>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.35fr)_minmax(300px,0.8fr)]">
        <section className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">Quick Actions</h2>
              <p className="text-sm text-slate-500">Use existing workflows only</p>
            </div>
            <span className="rounded-full bg-[#FFF7ED] px-3 py-1 text-xs font-semibold text-[#C2410C]">BrickOps</span>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {quickActions.map((action) => {
              const Icon = action.icon;
              return (
                <Link
                  key={action.title}
                  href={action.href}
                  className="group rounded-2xl border border-slate-200 bg-[#FCFCFD] p-3 transition hover:border-[#FDBA74] hover:bg-[#FFF7ED]"
                >
                  <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-slate-100 text-slate-700 transition group-hover:bg-[#FED7AA] group-hover:text-[#C2410C]">
                    <Icon className="h-5 w-5" />
                  </div>
                  <p className="mt-3 text-sm font-semibold text-slate-900">{action.title}</p>
                </Link>
              );
            })}
          </div>
        </section>

        <section className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">Attention Required</h2>
              <p className="text-sm text-slate-500">Maximum 3 unresolved alerts</p>
            </div>
            <Link href="/dashboard/alerts" className="text-sm font-semibold text-[#C2410C] hover:text-[#9A3412]">
              View all
            </Link>
          </div>

          <div className="mt-4 space-y-3">
            {alerts.length ? (
              alerts.map((alert) => (
                <article key={alert.id} className="rounded-2xl border border-slate-200 bg-slate-50 p-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 gap-3">
                      <div className={`mt-0.5 flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-2xl ${alertTone(alert.severity).iconWrap}`}>
                        <AlertTriangle className={`h-4 w-4 ${alertTone(alert.severity).icon}`} />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900">{alert.message}</p>
                        <p className="mt-1 text-xs text-slate-500">
                          {alert.alertType}
                          {alert.plant?.name ? ` • ${alert.plant.name}` : ""}
                          {` • ${formatDateTime(alert.createdAt)}`}
                        </p>
                      </div>
                    </div>
                    <Link
                      href="/dashboard/alerts"
                      className={`inline-flex flex-shrink-0 rounded-xl border px-3 py-2 text-xs font-semibold ${alertTone(alert.severity).button}`}
                    >
                      Review
                    </Link>
                  </div>
                </article>
              ))
            ) : (
              <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-4 py-6 text-center text-sm text-slate-500">
                No unresolved alerts.
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

function KpiCard({
  title,
  value,
  note,
  icon: Icon,
  tone,
  suffix
}: {
  title: string;
  value: string;
  note?: string;
  icon: ComponentType<{ className?: string }>;
  tone: "default" | "success" | "danger";
  suffix?: string;
}) {
  const palette =
    tone === "success"
      ? {
          iconWrap: "bg-emerald-50 text-emerald-600",
          value: "text-emerald-600"
        }
      : tone === "danger"
      ? {
          iconWrap: "bg-rose-50 text-rose-600",
          value: "text-rose-600"
        }
      : {
          iconWrap: "bg-[#FFF7ED] text-[#C2410C]",
          value: "text-slate-900"
        };

  return (
    <article className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 gap-3">
          <div className={`flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-2xl ${palette.iconWrap}`}>
            <Icon className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-medium text-slate-500">{title}</p>
            <p className={`mt-1 text-2xl font-semibold tracking-tight ${palette.value}`}>
              {value}
              {suffix ? <span className="ml-1 text-base font-medium text-slate-500">{suffix}</span> : null}
            </p>
          </div>
        </div>
      </div>
      {note ? <p className="mt-3 text-xs text-slate-500">{note}</p> : null}
    </article>
  );
}

function formatCurrency(value?: number) {
  if (typeof value !== "number" || Number.isNaN(value)) return "₹0";
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(value);
}

function formatCount(value?: number) {
  if (typeof value !== "number" || Number.isNaN(value)) return "0";
  return new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 }).format(value);
}

function formatQuantity(value?: number) {
  if (typeof value !== "number" || Number.isNaN(value)) return "0";
  return new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 }).format(value);
}

function formatDateTime(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  }).format(date);
}

function alertTone(severity: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL") {
  if (severity === "CRITICAL" || severity === "HIGH") {
    return {
      iconWrap: "bg-rose-50",
      icon: "text-rose-600",
      button: "border-rose-200 text-rose-700 hover:bg-rose-50"
    };
  }

  return {
    iconWrap: "bg-amber-50",
    icon: "text-amber-600",
    button: "border-amber-200 text-amber-700 hover:bg-amber-50"
  };
}
