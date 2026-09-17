"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { ChevronDown, LogIn, Menu, Play, X, Layers, Sparkles, Smartphone, Download } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import type { MarketingNavGroup } from "@/modules/marketing/types";

const plansHref = "/pricing";
const watchDemoHref = "https://youtu.be/bc1BbvlWmNY";

const BRICKOPS_ANDROID_APP = {
  version: "1.0.0",
  size: "116 MB",
  platform: "Android",
  downloadUrl:
    "https://drive.usercontent.google.com/download?id=1eCl17ekSSwZAjX3KAkWhG1Eu62HjH_PX&export=download&confirm=t",
};

export function MarketingHeader({
  navigation,
  demoHref,
  loginHref
}: {
  navigation: MarketingNavGroup[];
  demoHref: string;
  loginHref: string;
}) {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const [downloadModalOpen, setDownloadModalOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [openDesktopGroup, setOpenDesktopGroup] = useState<string | null>(null);
  const [openMobileGroups, setOpenMobileGroups] = useState<Record<string, boolean>>({});
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  const isGroupActive = (group: MarketingNavGroup) => {
    if (!pathname) return false;
    if (group.href && (pathname === group.href || (group.href !== "/" && pathname.startsWith(group.href)))) return true;
    if (group.items?.some((item) => pathname === item.href || (item.href !== "/" && pathname.startsWith(item.href)))) return true;
    if (group.label === "Features" && pathname.startsWith("/features")) return true;
    return false;
  };

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 12);
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    document.body.style.overflow = (menuOpen || downloadModalOpen) ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [menuOpen, downloadModalOpen]);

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
      const focusable = Array.from(dialogRef.current.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')).filter((element) => !element.hasAttribute("aria-hidden"));
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;
      if (event.shiftKey && active === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && active === last) { event.preventDefault(); first.focus(); }
    };
    document.addEventListener("keydown", handleKeyDown);
    if (menuOpen) {
      document.body.setAttribute("data-mobile-menu-open", "true");
    } else {
      document.body.removeAttribute("data-mobile-menu-open");
    }
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.removeAttribute("data-mobile-menu-open");
      trigger?.focus();
    };
  }, [menuOpen]);

  return (
    <>
      <header className={`sticky top-0 z-50 border-b backdrop-blur-xl transition-all duration-200 ${scrolled ? "border-slate-200/90 bg-white/95 shadow-[0_8px_30px_rgba(15,23,42,0.06)]" : "border-slate-200/60 bg-white/95"}`}>
        <div className="mx-auto flex h-[54px] xs:h-[58px] sm:h-[68px] lg:h-[82px] w-full max-w-[1440px] items-center justify-between gap-3 sm:gap-4 px-3.5 sm:px-6 lg:px-8">
          
          {/* Logo */}
          <div className="flex items-center flex-none">
            <Link className="flex items-center rounded-lg focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-orange-100" href="/">
              <img src="/logo_transparent.png" alt="BrickOps" className="h-[28px] xs:h-[32px] sm:h-[40px] lg:h-[48px] w-auto max-w-[140px] xs:max-w-[170px] sm:max-w-[220px] object-contain transition duration-200 hover:opacity-90" />
            </Link>
          </div>

          {/* Desktop Navigation Links & Dropdowns */}
          <nav aria-label="Primary navigation" className="hidden items-center gap-1.5 lg:flex">
            {navigation.map((group) => {
              const active = isGroupActive(group);
              return group.items?.length ? (
                <div className="relative" key={group.label}>
                  <button
                    aria-expanded={openDesktopGroup === group.label}
                    className={`relative inline-flex min-h-11 items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-orange-100 ${
                      openDesktopGroup === group.label || active
                        ? "text-[#E9500E]"
                        : "text-slate-700 hover:bg-slate-100/80 hover:text-[#0F172A]"
                    }`}
                    data-track={`nav-${group.label.toLowerCase()}`}
                    onBlur={(event) => { if (!event.currentTarget.parentElement?.contains(event.relatedTarget as Node | null)) setOpenDesktopGroup(null); }}
                    onClick={() => setOpenDesktopGroup((current) => current === group.label ? null : group.label)}
                    type="button"
                  >
                    <span>{group.label}</span>
                    <ChevronDown className={`h-4 w-4 transition-transform duration-200 ${openDesktopGroup === group.label ? "rotate-180 text-[#E9500E]" : active ? "text-[#E9500E]" : "text-slate-400"}`} />
                    {active ? (
                      <span className="absolute bottom-1 left-4 right-7 h-[2.5px] rounded-full bg-[#E9500E]" />
                    ) : null}
                  </button>

                  {openDesktopGroup === group.label ? (
                    <motion.div
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 8 }}
                      transition={{ duration: 0.15 }}
                      className="absolute left-0 top-[calc(100%+0.5rem)] z-50 min-w-[310px] rounded-2xl border border-slate-200 bg-white p-2.5 shadow-[0_25px_70px_rgba(15,23,42,0.22)] ring-1 ring-slate-900/5"
                    >
                      <div className="mb-1.5 flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                        <Sparkles className="h-3.5 w-3.5 text-[#E9500E]" />
                        <span>{group.label}</span>
                      </div>
                      {group.items.map((item) => (
                        <Link
                          className="group flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-orange-50/80 hover:text-[#E9500E] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-orange-100"
                          href={item.href}
                          key={item.label}
                          onClick={() => setOpenDesktopGroup(null)}
                        >
                          <span>{item.label}</span>
                          <ChevronDown className="-rotate-90 h-3.5 w-3.5 opacity-0 transition-opacity group-hover:opacity-100" />
                        </Link>
                      ))}
                    </motion.div>
                  ) : null}
                </div>
              ) : (
                <Link
                  className={`relative inline-flex min-h-11 items-center rounded-xl px-4 py-2 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-orange-100 ${
                    active ? "text-[#E9500E]" : "text-slate-700 hover:bg-slate-100/80 hover:text-[#0F172A]"
                  }`}
                  data-track={`nav-${group.label.toLowerCase().replace(/\s+/g, "-")}`}
                  href={group.href ?? "#"}
                  key={group.label}
                >
                  <span>{group.label}</span>
                  {active ? (
                    <span className="absolute bottom-1 left-4 right-4 h-[2.5px] rounded-full bg-[#E9500E]" />
                  ) : null}
                </Link>
              );
            })}
          </nav>

          {/* Desktop Actions — Reordered with Login at the Far Right End */}
          <div className="hidden items-center gap-2.5 lg:flex">
            {/* Watch Demo */}
            <a
              href={watchDemoHref}
              target="_blank"
              rel="noopener noreferrer"
              className="group inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#0F1B33] px-4 text-sm font-bold text-white shadow-[0_4px_14px_rgba(15,27,51,0.18)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#1A2C50] hover:shadow-[0_8px_20px_rgba(15,27,51,0.25)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-slate-200"
              data-track="header-watch-demo"
            >
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#E9500E] text-white shadow-xs transition-transform group-hover:scale-105 flex-none">
                <Play className="h-2.5 w-2.5 fill-current text-white translate-x-[0.5px]" />
              </span>
              <span>Watch Demo</span>
            </a>

            {/* Book Demo */}
            <Link
              className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-slate-300 bg-white px-4 text-sm font-bold text-[#0F1B33] shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-slate-400 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-slate-200"
              data-track="header-demo-click"
              href={demoHref}
            >
              Book Demo
            </Link>

            {/* View Plans (Primary CTA) */}
            <Link
              className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-gradient-to-r from-[#E9500E] via-[#F05A17] to-[#D9470A] px-5 text-sm font-bold text-white shadow-[0_8px_22px_rgba(233,80,14,0.30)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_12px_28px_rgba(233,80,14,0.42)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-orange-200"
              data-track="header-view-plans-click"
              href={plansHref}
            >
              View Plans
            </Link>

            {/* Download App Button */}
            <button
              onClick={() => setDownloadModalOpen(true)}
              className="group inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-300/90 bg-white px-4 text-sm font-bold text-[#0F1B33] shadow-2xs transition-all duration-200 hover:-translate-y-0.5 hover:border-slate-400 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-slate-200"
            >
              <Smartphone className="h-4 w-4 text-slate-600 transition-colors group-hover:text-[#0F1B33]" />
              <span>Download App</span>
            </button>

            {/* Login Button — Moved to Far Right End */}
            <Link
              className="group inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-300/90 bg-white px-4 text-sm font-bold text-[#0F1B33] shadow-2xs transition-all duration-200 hover:-translate-y-0.5 hover:border-orange-400 hover:bg-orange-50/40 hover:text-[#E9500E] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-orange-200"
              data-track="login-click"
              href={loginHref}
            >
              <LogIn className="h-4 w-4 text-slate-600 transition-colors group-hover:text-[#E9500E]" />
              <span>Login</span>
            </Link>
          </div>

          {/* Mobile Right Controls (Sleek Compact Proportions) */}
          <div className="flex items-center gap-2 sm:gap-2.5 lg:hidden flex-none">
            <Link
              className="inline-flex h-9 sm:h-10 items-center justify-center rounded-xl bg-gradient-to-r from-[#E9500E] via-[#F05A17] to-[#D9470A] px-3.5 sm:px-4 text-xs sm:text-sm font-bold text-white shadow-xs transition-all duration-200 hover:shadow-md active:scale-95 flex-none"
              data-track="header-view-plans-mobile"
              href={plansHref}
            >
              View Plans
            </Link>
            <button
              ref={menuButtonRef}
              aria-controls="mobile-marketing-menu"
              aria-expanded={menuOpen}
              aria-label={menuOpen ? "Close menu" : "Open menu"}
              className="inline-flex h-9 w-9 sm:h-10 sm:w-10 flex-none shrink-0 cursor-pointer items-center justify-center rounded-xl border border-slate-300 bg-white text-[#0B1739] shadow-2xs transition-all duration-200 hover:bg-slate-50 hover:border-slate-400 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-200"
              onClick={() => setMenuOpen((current) => !current)}
              type="button"
            >
              {menuOpen ? (
                <X size={22} strokeWidth={2.3} className="text-[#0B1739] shrink-0" />
              ) : (
                <Menu size={22} strokeWidth={2.3} className="text-[#0B1739] shrink-0" />
              )}
            </button>
          </div>

        </div>
      </header>

      {/* Mobile Right-to-Left Slide-Over Sidebar Drawer */}
      {menuOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          {/* Backdrop Overlay */}
          <div
            aria-hidden="true"
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs transition-opacity duration-300 animate-in fade-in-0"
            onClick={() => setMenuOpen(false)}
          />

          {/* Sidebar Drawer Panel (Right to Left Slide) */}
          <div
            ref={dialogRef}
            className="fixed inset-y-0 right-0 flex w-full max-w-sm flex-col overflow-y-auto bg-white px-5 pb-8 pt-5 shadow-2xl transition-transform duration-300 ease-out animate-in slide-in-from-right"
            id="mobile-marketing-menu"
            role="dialog"
            aria-modal="true"
            aria-label="Marketing menu"
          >
            {/* Drawer Top Header */}
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <Link href="/" onClick={() => setMenuOpen(false)}>
                <img src="/logo_transparent.png" alt="BrickOps" className="h-10 w-auto object-contain" />
              </Link>
              <button
                ref={closeButtonRef}
                className="inline-flex h-9 w-9 sm:h-10 sm:w-10 flex-none shrink-0 cursor-pointer items-center justify-center rounded-xl border border-slate-300 bg-white text-[#0B1739] hover:bg-slate-50 hover:border-slate-400 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-200"
                onClick={() => setMenuOpen(false)}
                type="button"
              >
                <X size={22} strokeWidth={2.3} className="text-[#0B1739] shrink-0" />
                <span className="sr-only">Close menu</span>
              </button>
            </div>

            {/* Primary Mobile CTA */}
            <Link
              className="mt-5 inline-flex min-h-[50px] items-center justify-center rounded-xl bg-gradient-to-r from-[#E9500E] via-[#F05A17] to-[#D9470A] px-5 text-sm font-bold text-white shadow-[0_10px_24px_rgba(233,80,14,0.25)]"
              href={plansHref}
              onClick={() => setMenuOpen(false)}
            >
              View Plans &amp; Trials
            </Link>

            {/* Nav Links & Accordions */}
            <div className="mt-5 space-y-2.5">
              {navigation.map((group) => group.items?.length ? (
                <div className="rounded-2xl border border-slate-200/90 bg-slate-50/50" key={group.label}>
                  <button
                    aria-expanded={Boolean(openMobileGroups[group.label])}
                    className="flex min-h-12 w-full items-center justify-between px-4 py-3 text-left text-sm font-bold text-[#0F172A] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-orange-100"
                    onClick={() => setOpenMobileGroups((current) => ({ ...current, [group.label]: !current[group.label] }))}
                    type="button"
                  >
                    <span className="flex items-center gap-2">
                      <Layers className="h-4 w-4 text-[#E9500E]" />
                      <span>{group.label}</span>
                    </span>
                    <ChevronDown className={`h-4 w-4 transition-transform duration-200 ${openMobileGroups[group.label] ? "rotate-180 text-[#E9500E]" : "text-slate-400"}`} />
                  </button>
                  {openMobileGroups[group.label] ? (
                    <div className="space-y-1 border-t border-slate-200 bg-white p-2">
                      {group.items.map((item) => (
                        <Link
                          className="block rounded-xl px-3.5 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-orange-50/60 hover:text-[#E9500E] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-orange-100"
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
                  className="block rounded-2xl border border-slate-200/90 px-4 py-3 text-sm font-bold text-[#0F172A] hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-orange-100"
                  href={group.href ?? "#"}
                  key={group.label}
                  onClick={() => setMenuOpen(false)}
                >
                  {group.label}
                </Link>
              ))}
            </div>

            {/* Bottom Quick Action Links */}
            <div className="mt-6 grid gap-2.5 border-t border-slate-100 pt-5">
              <a
                href={watchDemoHref}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#0F1B33] px-4 text-sm font-bold text-white shadow-xs transition hover:bg-[#1A2C50]"
                onClick={() => setMenuOpen(false)}
              >
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-red-600 text-white flex-none shadow-xs">
                  <Play className="h-3 w-3 fill-current text-white translate-x-[0.5px]" />
                </span>
                <span>Watch Demo</span>
              </a>

              <Link
                className="inline-flex min-h-[48px] items-center justify-center rounded-xl border border-slate-300 bg-white px-5 text-sm font-bold text-[#0F1B33] hover:border-slate-400"
                href={demoHref}
                onClick={() => setMenuOpen(false)}
              >
                Book a Free Demo
              </Link>

              <button
                onClick={() => { setMenuOpen(false); setDownloadModalOpen(true); }}
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-5 text-sm font-bold text-[#0F1B33] hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-slate-200"
              >
                <Smartphone className="h-4 w-4" />
                <span>Download App</span>
              </button>

              <Link
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-orange-200 bg-orange-50/60 px-5 text-sm font-bold text-[#E9500E] hover:bg-orange-100/60"
                href={loginHref}
                onClick={() => setMenuOpen(false)}
              >
                <LogIn className="h-4 w-4 text-[#E9500E]" />
                <span>Customer Login</span>
              </Link>
            </div>

          </div>
        </div>
      ) : null}
      {/* Download Modal Overlay */}
      <DownloadModal isOpen={downloadModalOpen} onClose={() => setDownloadModalOpen(false)} />
    </>
  );
}

function DownloadModal({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const modalRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs transition-opacity animate-in fade-in-0 duration-200" onClick={onClose} aria-hidden="true" />
      <div
        ref={modalRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="download-modal-title"
        className="relative z-10 w-full max-w-md overflow-hidden rounded-3xl bg-white p-6 shadow-2xl animate-in zoom-in-95 fade-in-0 duration-200"
      >
        <button
          onClick={onClose}
          className="absolute right-4 top-4 rounded-full p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-600 focus:outline-none focus:ring-2 focus:ring-slate-200"
          aria-label="Close modal"
        >
          <X className="h-5 w-5" />
        </button>
        <div className="flex flex-col items-center text-center">
          <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-slate-100 text-[#0F1B33]">
            <Smartphone className="h-8 w-8" />
          </div>
          <h2 id="download-modal-title" className="mb-1 text-2xl font-bold text-[#0F1B33]">Get BrickOps on Mobile</h2>
          <p className="mb-6 text-sm text-slate-500">Manage your brick plant anytime, anywhere.</p>
          
          <div className="mb-6 w-full rounded-2xl border border-slate-200 bg-slate-50 p-4">
            <h3 className="mb-3 text-sm font-bold text-slate-800">Official BrickOps Android Application</h3>
            <div className="grid grid-cols-3 gap-2 divide-x divide-slate-200 border-t border-slate-200 pt-3 text-xs text-slate-600">
              <div className="flex flex-col"><span className="font-semibold text-slate-900">Version</span>{BRICKOPS_ANDROID_APP.version}</div>
              <div className="flex flex-col"><span className="font-semibold text-slate-900">Size</span>{BRICKOPS_ANDROID_APP.size}</div>
              <div className="flex flex-col"><span className="font-semibold text-slate-900">Platform</span>{BRICKOPS_ANDROID_APP.platform}</div>
            </div>
          </div>

          <a
            href={BRICKOPS_ANDROID_APP.downloadUrl}
            className="mb-6 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#E9500E] via-[#F05A17] to-[#D9470A] px-5 py-3.5 text-base font-bold text-white shadow-md transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg focus:outline-none focus:ring-4 focus:ring-orange-200"
          >
            <Download className="h-5 w-5" />
            Download APK
          </a>

          <div className="flex flex-col items-center gap-2">
            <img 
              src={`https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${encodeURIComponent(BRICKOPS_ANDROID_APP.downloadUrl)}`}
              alt="QR Code to download APK"
              className="h-32 w-32 rounded-xl border border-slate-200 p-2 shadow-sm"
            />
            <span className="text-xs font-medium text-slate-400">Scan with your phone to download</span>
          </div>
        </div>
      </div>
    </div>
  );
}

