"use client";

import { ReactNode, useEffect, useMemo, useState } from "react";
import { X } from "lucide-react";
import { PlantDto } from "@/types/api";
import { DashboardContent } from "./DashboardContent";
import { DashboardSidebar } from "./DashboardSidebar";
import { DashboardTopbar } from "./DashboardTopbar";

type DashboardShellProps = {
  children: ReactNode;
  title?: string;
  subtitle?: string;
  plants: PlantDto[];
  activePlant: PlantDto | null;
  onSetActivePlant: (plantId: string) => void;
  userName: string;
  roleName: string;
  onLogout: () => void;
  logoutPending?: boolean;
};

export function DashboardShell({
  children,
  title = "Dashboard",
  subtitle,
  plants,
  activePlant,
  onSetActivePlant,
  userName,
  roleName,
  onLogout,
  logoutPending
}: DashboardShellProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const userInitial = useMemo(() => (userName?.[0] ?? "U").toUpperCase(), [userName]);

  useEffect(() => {
    if (!sidebarOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setSidebarOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [sidebarOpen]);

  return (
    <div className="h-screen overflow-hidden bg-[#F8FAFC]">
      <div className="flex h-full">
        <div className="hidden lg:block">
          <DashboardSidebar
            mobile={false}
            plants={plants}
            activePlant={activePlant}
            onSetActivePlant={onSetActivePlant}
            userName={userName}
            roleName={roleName}
            onLogout={onLogout}
            logoutPending={logoutPending}
          />
        </div>

        {sidebarOpen ? (
          <div className="fixed inset-0 z-40 bg-slate-950/50 lg:hidden" onClick={() => setSidebarOpen(false)}>
            <div className="relative h-full w-[280px]" onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                aria-label="Close sidebar menu"
                className="absolute right-3 top-3 z-50 inline-flex h-11 w-11 items-center justify-center rounded-full border border-slate-700/50 bg-slate-900/80 text-slate-100 shadow-sm backdrop-blur hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
              <DashboardSidebar
                mobile
                plants={plants}
                activePlant={activePlant}
                onSetActivePlant={onSetActivePlant}
                userName={userName}
                roleName={roleName}
                onLogout={onLogout}
                logoutPending={logoutPending}
              />
            </div>
          </div>
        ) : null}

        <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
          <DashboardTopbar
            title={title}
            subtitle={subtitle ?? `Welcome back, ${userName}`}
            userInitial={userInitial}
            onMenuToggle={() => setSidebarOpen(true)}
          />
          <DashboardContent>{children}</DashboardContent>
        </div>
      </div>
    </div>
  );
}
