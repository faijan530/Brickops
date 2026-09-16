"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { BarChart3, Building2, CreditCard, Gauge, Inbox, KeyRound, LogOut, Menu, ShieldCheck, SlidersHorizontal, X } from "lucide-react";
import { useEffect, useState } from "react";
import { platformLogout } from "@/modules/platform-admin/api";
import { usePlatformAdminStore } from "@/store/platform-admin.store";

const nav = [
  { href: "/platform-admin", label: "Overview", icon: BarChart3 },
  { href: "/platform-admin/usage", label: "Usage", icon: Gauge },
  { href: "/platform-admin/tenants", label: "Tenants", icon: Building2 },
  { href: "/platform-admin/leads", label: "Enquiries", icon: Inbox },
  { href: "/platform-admin/password-recovery", label: "Password recovery", icon: KeyRound },
  { href: "/platform-admin/plans", label: "Plans", icon: CreditCard },
  { href: "/platform-admin/plan-policies", label: "Plan policies", icon: SlidersHorizontal }
];

export function PlatformAdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { accessToken, admin, clearAuth } = usePlatformAdminStore();
  const [mounted, setMounted] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const loginPage = pathname === "/platform-admin/login";

  useEffect(() => setMounted(true), []);
  useEffect(() => {
    if (mounted && !loginPage && !accessToken) router.replace("/platform-admin/login");
  }, [accessToken, loginPage, mounted, router]);

  if (loginPage) return <>{children}</>;
  if (!mounted || !accessToken) return <div className="min-h-screen bg-slate-50" />;

  const logout = async () => {
    try { await platformLogout(); } catch { /* local session is cleared even if server session is already invalid */ }
    clearAuth();
    router.replace("/platform-admin/login");
  };

  const Sidebar = () => (
    <div className="flex h-full flex-col bg-slate-950 text-white">
      <div className="border-b border-slate-800 px-5 py-5">
        <div className="flex items-center gap-3">
          <span className="rounded-xl bg-orange-500 p-2"><ShieldCheck className="h-5 w-5" /></span>
          <div><p className="font-semibold">BrickOps Control</p><p className="text-xs text-slate-400">Platform administration</p></div>
        </div>
      </div>
      <nav className="flex-1 space-y-1 p-3">
        {nav.map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href || (item.href !== "/platform-admin" && pathname.startsWith(item.href));
          return (
            <Link key={item.href} href={item.href} onClick={() => setMobileOpen(false)} className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium ${active ? "bg-white text-slate-950" : "text-slate-300 hover:bg-slate-900"}`}>
              <Icon className="h-4 w-4" />{item.label}
            </Link>
          );
        })}
      </nav>
      <div className="border-t border-slate-800 p-4">
        <p className="truncate text-sm font-medium">{admin?.fullName}</p>
        <p className="truncate text-xs text-slate-400">{admin?.role.replaceAll("_", " ")}</p>
        <button onClick={() => void logout()} className="mt-3 flex w-full items-center gap-2 rounded-xl border border-slate-700 px-3 py-2 text-sm text-slate-200 hover:bg-slate-900"><LogOut className="h-4 w-4" />Sign out</button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <aside className="fixed inset-y-0 left-0 hidden w-64 lg:block"><Sidebar /></aside>
      {mobileOpen ? <div className="fixed inset-0 z-50 lg:hidden"><button aria-label="Close navigation" onClick={() => setMobileOpen(false)} className="absolute inset-0 bg-black/40" /><aside className="relative h-full w-72"><Sidebar /><button onClick={() => setMobileOpen(false)} className="absolute right-3 top-3 rounded-lg p-2 text-slate-400"><X className="h-5 w-5" /></button></aside></div> : null}
      <div className="lg:pl-64">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-200 bg-white/95 px-4 backdrop-blur sm:px-6"><button onClick={() => setMobileOpen(true)} className="rounded-lg border border-slate-200 p-2 lg:hidden"><Menu className="h-5 w-5" /></button><div className="ml-auto text-right"><p className="text-sm font-medium">{admin?.email}</p><p className="text-xs text-slate-500">Separate platform security boundary</p></div></header>
        <main className="mx-auto max-w-7xl p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
