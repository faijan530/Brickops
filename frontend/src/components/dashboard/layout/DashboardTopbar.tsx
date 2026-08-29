import Link from "next/link";
import { Bell, CreditCard, Gauge, Zap } from "lucide-react";

type DashboardTopbarProps = {
  title: string;
  subtitle: string;
  userInitial: string;
  onMenuToggle: () => void;
};

export function DashboardTopbar({ title, subtitle, userInitial, onMenuToggle }: DashboardTopbarProps) {
  return (
    <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/90 backdrop-blur supports-[backdrop-filter]:bg-white/75">
      <div className="mx-auto flex h-16 max-w-[1400px] items-center justify-between gap-3 px-4 sm:h-[72px] sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <button
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-slate-700 lg:hidden"
            onClick={onMenuToggle}
            type="button"
            aria-label="Open sidebar menu"
          >
            <span className="space-y-1">
              <span className="block h-0.5 w-4 bg-current" />
              <span className="block h-0.5 w-4 bg-current" />
              <span className="block h-0.5 w-4 bg-current" />
            </span>
          </button>
          <div className="min-w-0">
            <h1 className="truncate text-xl font-semibold text-[#0F172A] sm:text-2xl">{title}</h1>
            <p className="truncate text-sm text-slate-600">{subtitle}</p>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          <div className="hidden items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-500 md:flex">
            <span>Search...</span>
            <span className="rounded border border-slate-300 px-1.5 py-0.5 text-xs">Ctrl K</span>
          </div>
          <Link href="/dashboard/action-items" className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-[#C2410C]" aria-label="Action Center" title="Action Center">
            <Bell className="h-4 w-4" />
          </Link>
          <Link href="/dashboard/plan-usage" className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-[#C2410C]" aria-label="My Plan & Usage" title="My Plan & Usage">
            <Gauge className="h-4 w-4" />
          </Link>
          <Link href="/dashboard/subscription" className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-[#C2410C]" aria-label="Subscription" title="Subscription">
            <CreditCard className="h-4 w-4" />
          </Link>
          <Link href="/dashboard" className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-[#C2410C]" aria-label="Quick dashboard" title="Quick dashboard">
            <Zap className="h-4 w-4" />
          </Link>
          <button className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 text-sm font-semibold text-slate-700" type="button" aria-label="User menu">
            {userInitial}
          </button>
        </div>
      </div>
    </header>
  );
}
