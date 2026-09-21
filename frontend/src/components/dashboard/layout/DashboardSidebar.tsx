"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import {
  BadgeIndianRupee,
  Boxes,
  Building2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Factory,
  History,
  LayoutDashboard,
  Receipt,
  Settings2,
  Settings,
  ShieldUser,
  Truck,
  UserCog,
  Users,
  Wrench,
  LogOut,
  Building
} from "lucide-react";
import { PlantDto } from "@/types/api";

type DashboardSidebarProps = {
  mobile?: boolean;
  plants: PlantDto[];
  activePlant: PlantDto | null;
  onSetActivePlant: (plantId: string) => void;
  userName: string;
  roleName: string;
  onLogout: () => void;
  logoutPending?: boolean;
};

type NavItem = {
  id: string;
  label: string;
  href?: string;
  disabled?: boolean;
  roles?: string[];
  icon: React.ComponentType<{ className?: string }>;
};

type NavGroup = {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  items: NavItem[];
};

const groups: NavGroup[] = [
  {
    id: "operations",
    label: "Operations",
    icon: Factory,
    items: [
      { id: "production", label: "Production", href: "/dashboard/production", icon: Factory },
      { id: "inventory", label: "Inventory", href: "/dashboard/inventory", icon: Boxes },
      { id: "material-purchases", label: "Material Purchases", href: "/dashboard/material-purchases", icon: Receipt },
      { id: "material-ledger", label: "Material Ledger", href: "/dashboard/material-ledger", icon: BadgeIndianRupee },
      { id: "material-adjustments", label: "Material Adjustments", href: "/dashboard/material-adjustments", icon: Settings2 },
      { id: "low-stock", label: "Low Stock Alerts", href: "/dashboard/low-stock", icon: Truck },
      { id: "sales", label: "Sales", href: "/dashboard/sales", icon: Truck },
      { id: "billing", label: "Billing", href: "/dashboard/invoices", icon: Receipt },
      { id: "expenses", label: "Expenses", href: "/dashboard/expenses", icon: BadgeIndianRupee }
    ]
  },
  {
    id: "management",
    label: "Management",
    icon: Users,
    items: [
      { id: "activity", label: "Activity Center", href: "/dashboard/activity", icon: History },
      { id: "plants", label: "Plant Control", href: "/dashboard/plants", roles: ["Owner"], icon: Building },
      { id: "customers", label: "Customers", href: "/dashboard/customers", icon: Users },
      { id: "vendors", label: "Vendors", href: "/dashboard/vendors", icon: Building2 },
      { id: "cashiers", label: "Cashier Accounts", href: "/dashboard/cashiers", roles: ["Owner", "Manager"], icon: ShieldUser },
      { id: "staff", label: "Staff", href: "/dashboard/staff", roles: ["Owner"], icon: ShieldUser }
    ]
  },
  {
    id: "labour",
    label: "Labour",
    icon: Users,
    items: [
      { id: "labour-overview", label: "Overview", href: "/dashboard/labour", icon: LayoutDashboard },
      { id: "labour-accounts", label: "Labour Accounts", href: "/dashboard/labour/accounts", icon: Users },
      { id: "labour-work", label: "Work Entries", href: "/dashboard/labour/work-entries", icon: Receipt },
      { id: "labour-payments", label: "Payments", href: "/dashboard/labour/payments", icon: BadgeIndianRupee },
      { id: "labour-reports", label: "Reports", href: "/dashboard/labour/reports", icon: LayoutDashboard },
      { id: "labour-categories", label: "Categories", href: "/dashboard/labour/categories", icon: Settings2 }
    ]
  },
  {
    id: "pricing",
    label: "Pricing",
    icon: BadgeIndianRupee,
    items: [
      { id: "brick-rates", label: "Brick Rates", disabled: true, icon: BadgeIndianRupee },
      { id: "customer-pricing", label: "Customer Pricing", disabled: true, icon: UserCog },
      { id: "transport-charges", label: "Transport Charges", disabled: true, icon: Truck }
    ]
  },
  {
    id: "configuration",
    label: "Configuration",
    icon: Settings2,
    items: [
      { id: "masters", label: "Masters", href: "/dashboard/masters", icon: Wrench },
      { id: "brick-sizes", label: "Brick Sizes", href: "/dashboard/masters?section=bricks", icon: Wrench },
      { id: "materials", label: "Materials", href: "/dashboard/masters?section=materials", icon: Factory },
      { id: "units", label: "Units", href: "/dashboard/masters?section=units", icon: Boxes },
      { id: "expense-categories", label: "Expense Categories", href: "/dashboard/masters?section=expenses", icon: Receipt },
      { id: "roles", label: "Roles", href: "/dashboard/masters?section=roles", icon: ShieldUser },
      { id: "preferences", label: "Preferences", href: "/dashboard/masters?section=preferences", icon: Settings }
    ]
  },
  {
    id: "settings",
    label: "Settings",
    icon: Settings,
    items: [
      { id: "business-profile", label: "Business Profile", href: "/dashboard/business-profile", roles: ["Owner"], icon: Building2 },
      { id: "sessions", label: "Sessions & Devices", href: "/dashboard/sessions", icon: ShieldUser },
      { id: "system-settings", label: "System Settings", disabled: true, icon: Settings },
      { id: "logout", label: "Logout", icon: LogOut }
    ]
  }
];

const defaultGroupState: Record<string, boolean> = {
  operations: true,
  management: true,
  labour: true,
  pricing: false,
  configuration: true,
  settings: true
};

const SIDEBAR_BASE = "bg-[#7A1F2B]";
const SIDEBAR_BORDER = "border-[#8D3340]";
const SIDEBAR_PANEL = "bg-[#6A1A25]/70";
const SIDEBAR_PANEL_BORDER = "border-[#9B4A56]/45";
const SIDEBAR_TEXT = "text-[#F8EDEE]";
const SIDEBAR_MUTED = "text-[#E7CDD2]";
const SIDEBAR_SOFT = "text-[#CFA8AF]";
const SIDEBAR_HOVER = "hover:bg-[#8A2A37]";
const SIDEBAR_ACTIVE = "bg-[#5F1620] text-white shadow-[inset_0_0_0_1px_rgba(255,255,255,0.06)]";
const SIDEBAR_ACTIVE_GLOW = "shadow-[inset_0_0_18px_rgba(255,255,255,0.05)]";

function pathActive(pathname: string, href?: string) {
  if (!href) return false;
  const clean = href.split("?")[0];
  return pathname === clean || (clean !== "/dashboard" && pathname.startsWith(clean));
}

export function DashboardSidebar({
  mobile = false,
  plants,
  activePlant,
  onSetActivePlant,
  userName,
  roleName,
  onLogout,
  logoutPending
}: DashboardSidebarProps) {
  const pathname = usePathname();
  const selectablePlants = useMemo(
    () => plants.filter((plant) => plant.status !== "INACTIVE"),
    [plants]
  );
  const [collapsed, setCollapsed] = useState(false);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>(defaultGroupState);
  const visibleGroups = useMemo(
    () => groups.map((group) => ({ ...group, items: group.items.filter((item) => !item.roles || item.roles.includes(roleName)) })).filter((group) => group.items.length > 0),
    [roleName]
  );

  useEffect(() => {
    if (mobile) {
      setCollapsed(false);
      return;
    }
    try {
      const collapsedStored = localStorage.getItem("brickops-sidebar-collapsed");
      if (collapsedStored) setCollapsed(collapsedStored === "1");
      const groupsStored = localStorage.getItem("brickops-sidebar-groups");
      if (groupsStored) setOpenGroups(JSON.parse(groupsStored) as Record<string, boolean>);
    } catch {
      setCollapsed(false);
    }
  }, [mobile]);

  useEffect(() => {
    const expandedForActive = { ...openGroups };
    for (const group of visibleGroups) {
      const hasActive = group.items.some((item) => pathActive(pathname, item.href));
      if (hasActive) expandedForActive[group.id] = true;
    }
    setOpenGroups(expandedForActive);
    if (!mobile) {
      localStorage.setItem("brickops-sidebar-groups", JSON.stringify(expandedForActive));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname, visibleGroups, mobile]);

  const sidebarWidth = mobile ? "w-[280px]" : collapsed ? "w-[78px]" : "w-[272px]";
  const nameInitial = useMemo(() => (userName?.[0] ?? "U").toUpperCase(), [userName]);

  const toggleGroup = (groupId: string) => {
    setOpenGroups((prev) => {
      const next = { ...prev, [groupId]: !prev[groupId] };
      if (!mobile) localStorage.setItem("brickops-sidebar-groups", JSON.stringify(next));
      return next;
    });
  };

  const toggleCollapsed = () => {
    const next = !collapsed;
    setCollapsed(next);
    localStorage.setItem("brickops-sidebar-collapsed", next ? "1" : "0");
  };

  return (
    <aside className={`flex h-full flex-shrink-0 flex-col overflow-y-auto border-r ${SIDEBAR_BORDER} ${SIDEBAR_BASE} p-3 pb-12 ${SIDEBAR_TEXT} transition-all duration-200 ${sidebarWidth}`}>
      <div className="flex items-center justify-between px-1 py-1">
        {!collapsed ? (
          <div className="flex items-center px-[18px]">
            <img src="/logo_dark_bg.png" alt="BrickOps Logo" className="w-[115px] h-auto object-contain" />
          </div>
        ) : (
          <div className="mx-auto flex items-center justify-center py-1">
            <img src="/logo_sidebar_icon_dark.png" alt="BrickOps Icon" className="w-7 h-auto object-contain" />
          </div>
        )}
        {!mobile ? (
          <button
            type="button"
            onClick={toggleCollapsed}
            className={`inline-flex h-8 w-8 items-center justify-center rounded-lg ${SIDEBAR_MUTED} ${SIDEBAR_HOVER}`}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>
        ) : null}
      </div>

      <div className="mt-3">
        {!collapsed ? <p className={`px-2 text-[11px] font-semibold uppercase tracking-[0.08em] ${SIDEBAR_SOFT}`}>Active Plant</p> : null}
        <div className={`mt-2 rounded-xl border ${SIDEBAR_PANEL_BORDER} ${SIDEBAR_PANEL} ${collapsed ? "p-2" : "p-3"}`} title={activePlant?.name ?? "No active plant"}>
          {activePlant ? (
            <>
              <div className="flex items-center gap-2">
                <Factory className={`h-4 w-4 ${SIDEBAR_MUTED}`} />
                {!collapsed ? <p className="truncate text-sm font-semibold">{activePlant.name}</p> : null}
              </div>
              {!collapsed ? <p className={`mt-1 truncate text-xs ${SIDEBAR_SOFT}`}>{activePlant.district} - {activePlant.state}</p> : null}
              {!collapsed && selectablePlants.length > 1 ? (
                <select
                  className={`mt-2 w-full rounded-lg border ${SIDEBAR_PANEL_BORDER} bg-[#8A2A37] px-2 py-1.5 text-xs text-white`}
                  value={activePlant.id}
                  onChange={(e) => onSetActivePlant(e.target.value)}
                >
                  {selectablePlants.map((plant) => <option key={plant.id} value={plant.id}>{plant.name}</option>)}
                </select>
              ) : null}
            </>
          ) : (
            <p className={`text-xs ${SIDEBAR_SOFT}`}>{collapsed ? "Plant" : "No plant configured yet."}</p>
          )}
        </div>
      </div>

      <div className="mt-3 space-y-1 pb-12">
        <NavLink
          href="/dashboard"
          label="Dashboard"
          icon={LayoutDashboard}
          active={pathname === "/dashboard"}
          collapsed={collapsed}
        />

        {visibleGroups.map((group) => {
          const groupHasActive = group.items.some((item) => pathActive(pathname, item.href));
          const open = openGroups[group.id];
          const GroupIcon = group.icon;
          return (
            <div key={group.id} className="rounded-xl">
              <button
                type="button"
                onClick={() => toggleGroup(group.id)}
                className={`flex h-10 w-full items-center ${collapsed ? "justify-center" : "justify-between px-3"} rounded-xl text-sm transition ${
                  groupHasActive ? `${SIDEBAR_ACTIVE} ${SIDEBAR_ACTIVE_GLOW}` : `${SIDEBAR_TEXT} ${SIDEBAR_HOVER}`
                }`}
                title={group.label}
              >
                <span className={`flex items-center gap-2 ${collapsed ? "" : "min-w-0"}`}>
                  <GroupIcon className="h-4 w-4 flex-shrink-0" />
                  {!collapsed ? <span className="truncate font-medium">{group.label}</span> : null}
                </span>
                {!collapsed ? <ChevronDown className={`h-4 w-4 transition-transform ${open ? "rotate-0" : "-rotate-90"}`} /> : null}
              </button>
              <div
                className={`overflow-hidden transition-all duration-200 ${open ? "max-h-[1000px] opacity-100" : "max-h-0 opacity-0"}`}
              >
                <div className={`${collapsed ? "mt-1 space-y-1" : "mt-1 space-y-1 pl-2"}`}>
                  {group.items.map((item) => (
                    item.id === "logout" ? (
                      <button
                        key={item.id}
                        onClick={onLogout}
                        disabled={logoutPending}
                        className={`flex h-10 w-full items-center rounded-xl text-sm transition ${
                          collapsed ? "justify-center" : "gap-2 px-3"
                        } ${logoutPending ? "opacity-60" : `${SIDEBAR_TEXT} ${SIDEBAR_HOVER}`}`}
                        title={item.label}
                      >
                        <item.icon className="h-4 w-4 flex-shrink-0" />
                        {!collapsed ? <span className="truncate">{logoutPending ? "Signing out..." : item.label}</span> : null}
                      </button>
                    ) : (
                      <NavLink
                        key={item.id}
                        href={item.href}
                        label={item.label}
                        icon={item.icon}
                        active={pathActive(pathname, item.href)}
                        disabled={item.disabled}
                        collapsed={collapsed}
                      />
                    )
                  ))}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className={`mt-auto rounded-xl border ${SIDEBAR_PANEL_BORDER} ${SIDEBAR_PANEL} p-2`}>
        <div className={`flex items-center ${collapsed ? "justify-center" : "gap-2 px-1 py-1"}`} title={userName}>
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-sm font-semibold text-slate-800">{nameInitial}</span>
          {!collapsed ? (
            <span className="min-w-0">
              <span className="block truncate text-sm font-semibold">{userName}</span>
              <span className={`block truncate text-xs ${SIDEBAR_SOFT}`}>{roleName}</span>
            </span>
          ) : null}
        </div>
      </div>
    </aside>
  );
}

function NavLink({
  href,
  label,
  icon: Icon,
  active,
  disabled,
  collapsed
}: {
  href?: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  active?: boolean;
  disabled?: boolean;
  collapsed: boolean;
}) {
  const base = `flex h-10 items-center rounded-xl text-sm transition ${
    collapsed ? "justify-center" : "gap-2 px-3"
  }`;
  const state = active
    ? `border-l-4 border-[#F4D7DB] ${SIDEBAR_ACTIVE} ${SIDEBAR_ACTIVE_GLOW} font-semibold text-white`
    : disabled
      ? "cursor-not-allowed text-[#B78990]"
      : `${SIDEBAR_TEXT} ${SIDEBAR_HOVER}`;
  const className = `${base} ${state}`;

  if (!href || disabled) {
    return (
      <span className={className} title={label}>
        <Icon className="h-4 w-4 flex-shrink-0" />
        {!collapsed ? <span className="truncate">{label}</span> : null}
      </span>
    );
  }

  return (
    <Link href={href} className={className} title={label}>
      <Icon className="h-4 w-4 flex-shrink-0" />
      {!collapsed ? <span className="truncate">{label}</span> : null}
    </Link>
  );
}
