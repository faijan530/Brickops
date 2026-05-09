import Link from "next/link";
import { PlantDto } from "@/types/api";

type NavItem = {
  label: string;
  href?: string;
  active?: boolean;
  disabled?: boolean;
};

type DashboardSidebarProps = {
  plants: PlantDto[];
  activePlant: PlantDto | null;
  onSetActivePlant: (plantId: string) => void;
  userName: string;
  roleName: string;
  onLogout: () => void;
  logoutPending?: boolean;
};

const navItems: NavItem[] = [
  { label: "Dashboard", href: "/dashboard", active: true },
  { label: "Production", disabled: true },
  { label: "Inventory", disabled: true },
  { label: "Dispatch", disabled: true },
  { label: "Billing", disabled: true },
  { label: "Masters", href: "/dashboard/masters" },
  { label: "Reports", disabled: true },
  { label: "Settings", disabled: true }
];

const shortcuts: NavItem[] = [
  { label: "Add Production", disabled: true },
  { label: "Create Dispatch", disabled: true },
  { label: "Add Inventory", disabled: true },
  { label: "Open Masters", href: "/dashboard/masters" }
];

export function DashboardSidebar({
  plants,
  activePlant,
  onSetActivePlant,
  userName,
  roleName,
  onLogout,
  logoutPending
}: DashboardSidebarProps) {
  return (
    <aside className="flex h-full w-[280px] flex-shrink-0 flex-col overflow-y-auto border-r border-slate-800 bg-[#0F172A] p-4 text-slate-100">
      <div>
        <p className="text-4xl font-semibold tracking-tight">
          Brick<span className="text-[#C2410C]">Ops</span>
          <span className="align-top text-sm">TM</span>
        </p>
      </div>

      <div className="mt-8">
        <p className="text-xs font-semibold uppercase tracking-[0.08em] text-slate-400">Active Plant</p>
        <div className="mt-2 rounded-xl border border-slate-700 bg-slate-900/60 p-3">
          {activePlant ? (
            <>
              <p className="truncate text-base font-semibold">{activePlant.name}</p>
              <p className="truncate text-xs text-slate-400">{activePlant.district}, {activePlant.state}</p>
              {plants.length > 1 ? (
                <select
                  className="mt-3 w-full rounded-lg border border-slate-700 bg-slate-800 px-2 py-1.5 text-sm text-slate-100"
                  value={activePlant.id}
                  onChange={(e) => onSetActivePlant(e.target.value)}
                >
                  {plants.map((plant) => (
                    <option key={plant.id} value={plant.id}>{plant.name}</option>
                  ))}
                </select>
              ) : null}
            </>
          ) : (
            <p className="text-sm text-slate-400">No plant configured yet.</p>
          )}
        </div>
      </div>

      <nav className="mt-6 space-y-1">
        {navItems.map((item) => {
          const className = `flex items-center rounded-xl px-3 py-2.5 text-sm font-medium transition ${
            item.active
              ? "bg-[#C2410C]/20 text-[#FDBA74]"
              : item.disabled
                ? "cursor-not-allowed text-slate-500"
                : "text-slate-200 hover:bg-slate-800"
          }`;

          if (item.href && !item.disabled) {
            return <Link key={item.label} className={className} href={item.href}>{item.label}</Link>;
          }
          return <span key={item.label} className={className}>{item.label}</span>;
        })}
      </nav>

      <div className="mt-6 border-t border-slate-800 pt-4">
        <p className="text-xs font-semibold uppercase tracking-[0.08em] text-slate-400">Shortcuts</p>
        <div className="mt-2 space-y-1">
          {shortcuts.map((item) => {
            const className = `flex items-center rounded-lg px-3 py-2 text-sm transition ${
              item.disabled ? "cursor-not-allowed text-slate-500" : "text-slate-300 hover:bg-slate-800"
            }`;
            if (item.href && !item.disabled) {
              return <Link key={item.label} className={className} href={item.href}>{item.label}</Link>;
            }
            return <span key={item.label} className={className}>{item.label}</span>;
          })}
        </div>
      </div>

      <div className="mt-auto rounded-xl border border-slate-800 bg-slate-900/70 p-3">
        <p className="truncate font-semibold">{userName}</p>
        <p className="text-sm text-slate-400">{roleName}</p>
        <button
          className="mt-3 w-full rounded-xl border border-slate-700 px-3 py-2 text-sm font-medium text-slate-200 hover:bg-slate-800 disabled:opacity-60"
          onClick={onLogout}
          disabled={logoutPending}
        >
          {logoutPending ? "Signing out..." : "Logout"}
        </button>
      </div>
    </aside>
  );
}
