"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ChevronDown, Menu, X } from "lucide-react";
import type { MarketingNavGroup } from "@/modules/marketing/types";

export function MarketingHeader({
  navigation,
  demoHref,
  loginHref
}: {
  navigation: MarketingNavGroup[];
  demoHref: string;
  loginHref: string;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [openDesktopGroup, setOpenDesktopGroup] = useState<string | null>(null);
  const [openMobileGroups, setOpenMobileGroups] = useState<Record<string, boolean>>({});

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 12);
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    document.body.style.overflow = menuOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [menuOpen]);

  useEffect(() => {
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMenuOpen(false);
        setOpenDesktopGroup(null);
      }
    };

    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, []);

  return (
    <>
      <header
        className={`sticky top-0 z-40 border-b transition ${
          scrolled ? "border-slate-200 bg-white/95 shadow-sm backdrop-blur" : "border-transparent bg-white/85 backdrop-blur"
        }`}
      >
        <div className="mx-auto flex h-20 w-full max-w-[1240px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <Link className="flex min-h-[44px] items-center gap-2 rounded-xl text-2xl font-semibold tracking-tight text-[#0F172A] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-orange-100" href="/">
            <span>Brick</span>
            <span className="text-[#C2410C]">Ops</span>
          </Link>

          <nav aria-label="Primary navigation" className="hidden items-center gap-1 lg:flex">
            {navigation.map((group) =>
              group.items?.length ? (
                <div className="relative" key={group.label}>
                  <button
                    aria-expanded={openDesktopGroup === group.label}
                    className="inline-flex min-h-11 items-center gap-1 rounded-xl px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-100 hover:text-[#0F172A] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-orange-100"
                    data-track={`nav-${group.label.toLowerCase()}`}
                    onBlur={(event) => {
                      if (!event.currentTarget.parentElement?.contains(event.relatedTarget as Node | null)) {
                        setOpenDesktopGroup(null);
                      }
                    }}
                    onClick={() => setOpenDesktopGroup((current) => (current === group.label ? null : group.label))}
                    type="button"
                  >
                    <span>{group.label}</span>
                    <ChevronDown className={`h-4 w-4 transition ${openDesktopGroup === group.label ? "rotate-180" : ""}`} />
                  </button>
                  {openDesktopGroup === group.label ? (
                    <div className="absolute left-0 top-[calc(100%+0.5rem)] min-w-[280px] rounded-2xl border border-slate-200 bg-white p-2 shadow-[0_24px_70px_rgba(15,23,42,0.12)]">
                      {group.items.map((item) => (
                        <Link
                          className="block rounded-xl px-4 py-3 text-sm text-slate-600 transition hover:bg-slate-50 hover:text-[#0F172A] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-orange-100"
                          href={item.href}
                          key={item.label}
                          onClick={() => setOpenDesktopGroup(null)}
                        >
                          {item.label}
                        </Link>
                      ))}
                    </div>
                  ) : null}
                </div>
              ) : (
                <Link
                  className="inline-flex min-h-11 items-center rounded-xl px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-100 hover:text-[#0F172A] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-orange-100"
                  data-track={`nav-${group.label.toLowerCase().replace(/\s+/g, "-")}`}
                  href={group.href ?? "#"}
                  key={group.label}
                >
                  {group.label}
                </Link>
              )
            )}
          </nav>

          <div className="hidden items-center gap-3 lg:flex">
            <Link
              className="inline-flex min-h-[52px] items-center justify-center rounded-2xl border border-slate-300 px-5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-slate-200"
              data-track="login-click"
              href={loginHref}
            >
              Login
            </Link>
            <Link className="onboard-btn-primary inline-flex items-center justify-center px-5 text-sm" data-track="header-demo-click" href={demoHref}>
              Book a Free Demo
            </Link>
          </div>

          <div className="flex items-center gap-2 lg:hidden">
            <Link
              className="onboard-btn-primary inline-flex min-h-[44px] items-center px-4 py-2 text-sm transition duration-200 hover:-translate-y-0.5"
              data-track="header-demo-click-mobile"
              href={demoHref}
            >
              Book Demo
            </Link>
            <button
              aria-controls="mobile-marketing-menu"
              aria-expanded={menuOpen}
              className="inline-flex h-11 w-11 items-center justify-center rounded-2xl border border-slate-300 bg-white text-slate-700 transition duration-200 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-orange-100"
              onClick={() => setMenuOpen((current) => !current)}
              type="button"
            >
              {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
              <span className="sr-only">{menuOpen ? "Close menu" : "Open menu"}</span>
            </button>
          </div>
        </div>
      </header>

      <div
        aria-hidden={!menuOpen}
        className={`fixed inset-0 z-50 transition duration-200 lg:hidden ${
          menuOpen ? "pointer-events-auto bg-slate-950/50 opacity-100" : "pointer-events-none bg-slate-950/0 opacity-0"
        }`}
      >
        <button
          aria-label="Close menu overlay"
          className="absolute inset-0 cursor-default"
          onClick={() => setMenuOpen(false)}
          type="button"
        />
          <div
            className={`absolute inset-y-0 right-0 flex w-full max-w-sm flex-col overflow-y-auto bg-white px-5 pb-8 pt-5 shadow-2xl transition duration-200 ${
              menuOpen ? "translate-x-0" : "translate-x-full"
            }`}
            id="mobile-marketing-menu"
            role="dialog"
            aria-modal="true"
            aria-label="Marketing menu"
          >
            <div className="flex items-center justify-between">
              <Link className="text-2xl font-semibold tracking-tight text-[#0F172A]" href="/" onClick={() => setMenuOpen(false)}>
                Brick<span className="text-[#C2410C]">Ops</span>
              </Link>
              <button
                className="inline-flex h-11 w-11 items-center justify-center rounded-2xl border border-slate-300 bg-white text-slate-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-orange-100"
                onClick={() => setMenuOpen(false)}
                type="button"
              >
                <X className="h-5 w-5" />
                <span className="sr-only">Close menu</span>
              </button>
            </div>

            <div className="mt-6 space-y-3">
              {navigation.map((group) =>
                group.items?.length ? (
                  <div className="rounded-2xl border border-slate-200" key={group.label}>
                    <button
                      aria-expanded={Boolean(openMobileGroups[group.label])}
                      className="flex min-h-12 w-full items-center justify-between px-4 py-3 text-left text-sm font-semibold text-[#0F172A] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-orange-100"
                      onClick={() =>
                        setOpenMobileGroups((current) => ({
                          ...current,
                          [group.label]: !current[group.label]
                        }))
                      }
                      type="button"
                    >
                      <span>{group.label}</span>
                      <ChevronDown className={`h-4 w-4 transition ${openMobileGroups[group.label] ? "rotate-180" : ""}`} />
                    </button>
                    {openMobileGroups[group.label] ? (
                      <div className="space-y-1 border-t border-slate-200 p-2">
                        {group.items.map((item) => (
                          <Link
                            className="block rounded-xl px-3 py-3 text-sm text-slate-600 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-orange-100"
                            href={item.href}
                            key={item.label}
                            onClick={() => setMenuOpen(false)}
                          >
                            {item.label}
                          </Link>
                        ))}
                      </div>
                    ) : null}
                  </div>
                ) : (
                  <Link
                    className="block rounded-2xl border border-slate-200 px-4 py-3 text-sm font-semibold text-[#0F172A] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-orange-100"
                    href={group.href ?? "#"}
                    key={group.label}
                    onClick={() => setMenuOpen(false)}
                  >
                    {group.label}
                  </Link>
                )
              )}
            </div>

            <div className="mt-6 grid gap-3">
              <Link className="onboard-btn-primary inline-flex items-center justify-center" href={demoHref} onClick={() => setMenuOpen(false)}>
                Book a Free Demo
              </Link>
              <Link
                className="inline-flex min-h-[52px] items-center justify-center rounded-2xl border border-slate-300 px-5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-slate-200"
                href={loginHref}
                onClick={() => setMenuOpen(false)}
              >
                Login
              </Link>
            </div>
          </div>
      </div>
    </>
  );
}
