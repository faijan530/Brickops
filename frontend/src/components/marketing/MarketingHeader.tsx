"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ChevronDown, LogIn, Menu, Play, X } from "lucide-react";
import type { MarketingNavGroup } from "@/modules/marketing/types";

const startFreeHref = "/register?plan=FREE";
const watchDemoHref = "https://youtu.be/bc1BbvlWmNY";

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
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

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
    if (!menuOpen) return;

    const trigger = menuButtonRef.current;
    closeButtonRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setMenuOpen(false);
        return;
      }

      if (event.key !== "Tab" || !dialogRef.current) return;
      const focusable = Array.from(
        dialogRef.current.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        )
      ).filter((element) => !element.hasAttribute("aria-hidden"));
      if (!focusable.length) return;

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;

      if (event.shiftKey && active === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      trigger?.focus();
    };
  }, [menuOpen]);

  return (
    <>
      <header className={`sticky top-0 z-40 border-b backdrop-blur-xl transition-all duration-200 ${scrolled ? "border-slate-200/90 bg-white/95 shadow-[0_8px_30px_rgba(15,23,42,0.05)]" : "border-slate-200/60 bg-white/95"}`}>
        <div className="mx-auto flex h-[86px] w-full max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center">
            <Link
              className="flex items-center rounded-lg focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-orange-100"
              href="/"
            >
              <img
                src="/logo_transparent.png"
                alt="BrickOps"
                className="h-12 sm:h-14 lg:h-[58px] w-auto object-contain transition duration-200 hover:opacity-90"
              />
            </Link>
          </div>

          <nav aria-label="Primary navigation" className="hidden items-center gap-1 lg:flex">
            {navigation.map((group) =>
              group.label !== "Product" && group.items?.length ? (
                <div className="relative" key={group.label}>
                  <button
                    aria-expanded={openDesktopGroup === group.label}
                    className="inline-flex min-h-11 items-center gap-1 rounded-lg px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-100 hover:text-[#0F172A] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-orange-100"
                    data-track={`nav-${group.label.toLowerCase()}`}
                    onBlur={(event) => {
                      if (!event.currentTarget.parentElement?.contains(event.relatedTarget as Node | null)) setOpenDesktopGroup(null);
                    }}
                    onClick={() => setOpenDesktopGroup((current) => (current === group.label ? null : group.label))}
                    type="button"
                  >
                    <span>{group.label}</span>
                    <ChevronDown className={`h-4 w-4 transition ${openDesktopGroup === group.label ? "rotate-180" : ""}`} />
                  </button>
                  {openDesktopGroup === group.label ? (
                    <div className="absolute left-0 top-[calc(100%+0.5rem)] min-w-[290px] rounded-2xl border border-slate-200 bg-white p-2 shadow-[0_24px_70px_rgba(15,23,42,0.12)]">
                      {group.items.map((item) => (
                        <Link className="block rounded-xl px-4 py-3 text-sm text-slate-600 transition hover:bg-slate-50 hover:text-[#0F172A] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-orange-100" href={item.href} key={item.label} onClick={() => setOpenDesktopGroup(null)}>
                          {item.label}
                        </Link>
                      ))}
                    </div>
                  ) : null}
                </div>
              ) : (
                <Link className="inline-flex min-h-11 items-center rounded-lg px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-100 hover:text-[#0F172A] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-orange-100" data-track={`nav-${group.label.toLowerCase().replace(/\s+/g, "-")}`} href={group.label === "Product" ? "#features" : group.href ?? "#"} key={group.label}>
                  {group.label}
                </Link>
              )
            )}
          </nav>

          <div className="hidden items-center gap-2.5 lg:flex">
            <Link
              className="group inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-bold text-[#0F1B33] shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-slate-400 hover:bg-slate-50 hover:text-[#E9500E] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-slate-200"
              data-track="login-click"
              href={loginHref}
            >
              <LogIn className="h-4 w-4 text-slate-600 transition-colors group-hover:text-[#E9500E]" />
              <span>Login</span>
            </Link>
            <a
              href={watchDemoHref}
              target="_blank"
              rel="noopener noreferrer"
              className="group inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#0F1B33] px-3.5 text-sm font-bold text-white shadow-[0_4px_14px_rgba(15,27,51,0.18)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#1A2C50] hover:shadow-[0_8px_20px_rgba(15,27,51,0.25)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-slate-200"
              data-track="header-watch-demo"
            >
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#E50914] text-white shadow-xs transition-transform group-hover:scale-110">
                <Play className="ml-0.5 h-2.5 w-2.5 fill-current" />
              </span>
              <span>Watch Demo</span>
            </a>
            <Link
              className="inline-flex min-h-[44px] items-center justify-center rounded-xl border-2 border-slate-300 bg-white px-4 text-sm font-bold text-[#0F1B33] shadow-2xs transition-all duration-200 hover:-translate-y-0.5 hover:border-orange-400 hover:bg-orange-50/30 hover:text-[#E9500E] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-orange-200"
              data-track="header-demo-click"
              href={demoHref}
            >
              Book Demo
            </Link>
            <Link
              className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-gradient-to-r from-[#E9500E] via-[#F05A17] to-[#D9470A] px-5 text-sm font-bold text-white shadow-[0_8px_22px_rgba(233,80,14,0.30)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_12px_28px_rgba(233,80,14,0.42)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-orange-200"
              data-track="header-start-free-click"
              href={startFreeHref}
            >
              Start Free
            </Link>
          </div>

          <div className="flex items-center gap-2 lg:hidden">
            <Link className="inline-flex min-h-[40px] items-center rounded-xl bg-gradient-to-r from-[#E9500E] to-[#D9470A] px-3.5 text-xs sm:text-sm font-bold text-white shadow-[0_8px_20px_rgba(233,80,14,0.20)]" data-track="header-start-free-mobile" href={startFreeHref}>Start Free</Link>
            <button ref={menuButtonRef} aria-controls="mobile-marketing-menu" aria-expanded={menuOpen} className="inline-flex h-10 w-10 sm:h-11 sm:w-11 items-center justify-center rounded-xl border border-slate-300 bg-white text-slate-700 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-orange-100" onClick={() => setMenuOpen((current) => !current)} type="button">
              {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
              <span className="sr-only">{menuOpen ? "Close menu" : "Open menu"}</span>
            </button>
          </div>
        </div>
      </header>

      {menuOpen ? (
        <div className="fixed inset-0 z-50 bg-slate-950/50 lg:hidden">
          <button aria-label="Close menu overlay" className="absolute inset-0 cursor-default" onClick={() => setMenuOpen(false)} type="button" />
          <div ref={dialogRef} className="absolute inset-y-0 right-0 flex w-full max-w-sm flex-col overflow-y-auto bg-white px-5 pb-8 pt-5 shadow-2xl" id="mobile-marketing-menu" role="dialog" aria-modal="true" aria-label="Marketing menu">
            <div className="flex items-center justify-between">
              <Link href="/" onClick={() => setMenuOpen(false)}>
                <img
                  src="/logo_transparent.png"
                  alt="BrickOps"
                  className="h-11 w-auto object-contain"
                />
              </Link>
              <button ref={closeButtonRef} className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-slate-300 bg-white text-slate-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-orange-100" onClick={() => setMenuOpen(false)} type="button"><X className="h-5 w-5" /><span className="sr-only">Close menu</span></button>
            </div>

            <Link className="mt-6 inline-flex min-h-[50px] items-center justify-center rounded-xl bg-gradient-to-r from-[#E9500E] via-[#F05A17] to-[#D9470A] px-5 text-sm font-bold text-white shadow-[0_12px_26px_rgba(233,80,14,0.22)]" href={startFreeHref} onClick={() => setMenuOpen(false)}>Start Free · No Card</Link>

            <div className="mt-5 space-y-3">
              {navigation.map((group) => group.label !== "Product" && group.items?.length ? (
                <div className="rounded-2xl border border-slate-200" key={group.label}>
                  <button aria-expanded={Boolean(openMobileGroups[group.label])} className="flex min-h-12 w-full items-center justify-between px-4 py-3 text-left text-sm font-semibold text-[#0F172A] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-orange-100" onClick={() => setOpenMobileGroups((current) => ({ ...current, [group.label]: !current[group.label] }))} type="button">
                    <span>{group.label}</span><ChevronDown className={`h-4 w-4 transition ${openMobileGroups[group.label] ? "rotate-180" : ""}`} />
                  </button>
                  {openMobileGroups[group.label] ? <div className="space-y-1 border-t border-slate-200 p-2">{group.items.map((item) => <Link className="block rounded-xl px-3 py-3 text-sm text-slate-600 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-orange-100" href={item.href} key={item.label} onClick={() => setMenuOpen(false)}>{item.label}</Link>)}</div> : null}
                </div>
              ) : <Link className="block rounded-2xl border border-slate-200 px-4 py-3 text-sm font-semibold text-[#0F172A] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-orange-100" href={group.label === "Product" ? "#features" : group.href ?? "#"} key={group.label} onClick={() => setMenuOpen(false)}>{group.label}</Link>)}
            </div>

            <div className="mt-6 grid gap-2.5">
              <a
                href={watchDemoHref}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#0F1B33] px-4 text-sm font-bold text-white shadow-sm transition hover:bg-[#1A2C50]"
                onClick={() => setMenuOpen(false)}
              >
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#E50914] text-white">
                  <Play className="ml-0.5 h-2.5 w-2.5 fill-current" />
                </span>
                <span>Watch Demo</span>
              </a>
              <Link className="inline-flex min-h-[48px] items-center justify-center rounded-xl border-2 border-slate-300 bg-white px-5 text-sm font-bold text-[#0F1B33] hover:border-orange-400 hover:text-[#E9500E]" href={demoHref} onClick={() => setMenuOpen(false)}>Book a Free Demo</Link>
              <Link className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-5 text-sm font-bold text-[#0F1B33] hover:bg-slate-100" href={loginHref} onClick={() => setMenuOpen(false)}>
                <LogIn className="h-4 w-4 text-slate-600" />
                <span>Customer Login</span>
              </Link>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
