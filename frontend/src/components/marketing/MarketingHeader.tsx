"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ChevronDown, ChevronRight, LogIn, Menu, Play, X } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion, type Variants } from "framer-motion";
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
  const shouldReduceMotion = useReducedMotion();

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

  const navListVariants: Variants = {
    hidden: { opacity: 0 },
    show: {
      opacity: 1,
      transition: {
        staggerChildren: shouldReduceMotion ? 0 : 0.04,
        delayChildren: shouldReduceMotion ? 0 : 0.02
      }
    }
  };

  const navItemVariants: Variants = {
    hidden: shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 6 },
    show: {
      opacity: 1,
      y: 0,
      transition: { duration: 0.2, ease: "easeOut" }
    }
  };

  return (
    <>
      <motion.header
        initial={shouldReduceMotion ? { opacity: 1, y: 0 } : { opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
        className={`sticky top-0 z-40 bg-white backdrop-blur-xl transition-colors duration-200 ${scrolled ? "border-b border-slate-200/80 shadow-[0_4px_20px_rgba(15,23,42,0.04)]" : "border-b border-slate-100"}`}
      >
        <div className="mx-auto flex h-[76px] sm:h-[82px] lg:h-[86px] w-full max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center">
            <motion.div
              whileHover={shouldReduceMotion ? {} : { scale: 1.02 }}
              whileTap={shouldReduceMotion ? {} : { scale: 0.98 }}
              transition={{ duration: 0.15 }}
            >
              <Link
                className="flex items-center rounded-lg focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-orange-100"
                href="/"
              >
                <img
                  src="/logo_transparent.png"
                  alt="BrickOps"
                  className="h-10 sm:h-12 lg:h-[54px] w-auto object-contain transition duration-200 hover:opacity-90"
                />
              </Link>
            </motion.div>
          </div>

          <nav aria-label="Primary navigation" className="hidden items-center gap-7 lg:gap-9 lg:flex">
            {navigation.map((group) =>
              group.label !== "Product" && group.items?.length ? (
                <div className="relative" key={group.label}>
                  <motion.button
                    whileHover={shouldReduceMotion ? {} : { y: -1, scale: 1.02 }}
                    whileTap={shouldReduceMotion ? {} : { scale: 0.98 }}
                    transition={{ duration: 0.15 }}
                    aria-expanded={openDesktopGroup === group.label}
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2 py-1.5 text-[15px] font-semibold text-slate-800 transition hover:text-[#E9500E] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-orange-100"
                    data-track={`nav-${group.label.toLowerCase()}`}
                    onBlur={(event) => {
                      if (!event.currentTarget.parentElement?.contains(event.relatedTarget as Node | null)) setOpenDesktopGroup(null);
                    }}
                    onClick={() => setOpenDesktopGroup((current) => (current === group.label ? null : group.label))}
                    type="button"
                  >
                    <span>{group.label}</span>
                    <ChevronDown className={`h-4 w-4 text-slate-600 transition duration-200 ${openDesktopGroup === group.label ? "rotate-180" : ""}`} />
                  </motion.button>
                  <AnimatePresence>
                    {openDesktopGroup === group.label ? (
                      <motion.div
                        initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -6, scale: 0.98 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -6, scale: 0.98 }}
                        transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                        className="absolute left-0 top-[calc(100%+0.5rem)] min-w-[260px] rounded-2xl border border-slate-200 bg-white p-2 shadow-[0_20px_50px_rgba(15,23,42,0.1)]"
                      >
                        {group.items.map((item) => (
                          <Link
                            className="block rounded-xl px-4 py-3 text-sm font-medium text-slate-700 transition hover:bg-slate-50 hover:text-[#E9500E] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-orange-100"
                            href={item.href}
                            key={item.label}
                            onClick={() => setOpenDesktopGroup(null)}
                          >
                            {item.label}
                          </Link>
                        ))}
                      </motion.div>
                    ) : null}
                  </AnimatePresence>
                </div>
              ) : (
                <motion.div
                  key={group.label}
                  whileHover={shouldReduceMotion ? {} : { y: -1, scale: 1.02 }}
                  whileTap={shouldReduceMotion ? {} : { scale: 0.98 }}
                  transition={{ duration: 0.15 }}
                >
                  <Link
                    className="inline-flex min-h-11 items-center rounded-lg px-2 py-1.5 text-[15px] font-semibold text-slate-800 transition hover:text-[#E9500E] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-orange-100"
                    data-track={`nav-${group.label.toLowerCase().replace(/\s+/g, "-")}`}
                    href={group.label === "Product" ? "#features" : group.href ?? "#"}
                  >
                    {group.label}
                  </Link>
                </motion.div>
              )
            )}
          </nav>

          <div className="hidden items-center gap-3 lg:flex">
            <motion.a
              whileHover={shouldReduceMotion ? {} : { y: -1, scale: 1.015 }}
              whileTap={shouldReduceMotion ? {} : { scale: 0.97 }}
              transition={{ duration: 0.15 }}
              href={watchDemoHref}
              target="_blank"
              rel="noopener noreferrer"
              className="group inline-flex min-h-[44px] items-center justify-center gap-2.5 rounded-xl bg-[#0B132B] px-4 text-sm font-semibold text-white shadow-xs transition-colors duration-200 hover:bg-[#131F42] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-slate-200"
              data-track="header-watch-demo"
            >
              <motion.span
                className="flex h-5 w-5 items-center justify-center rounded-full bg-[#E50914] text-white shadow-2xs"
                whileHover={shouldReduceMotion ? {} : { scale: 1.1, rotate: 5 }}
                transition={{ duration: 0.15 }}
              >
                <Play className="ml-0.5 h-2.5 w-2.5 fill-current" />
              </motion.span>
              <span>Watch Demo</span>
            </motion.a>

            <motion.div
              whileHover={shouldReduceMotion ? {} : { y: -1, scale: 1.015 }}
              whileTap={shouldReduceMotion ? {} : { scale: 0.97 }}
              transition={{ duration: 0.15 }}
            >
              <Link
                className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-[#0F172A] shadow-2xs transition-colors duration-200 hover:border-slate-400 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-slate-200"
                data-track="header-demo-click"
                href={demoHref}
              >
                Book Demo
              </Link>
            </motion.div>

            <motion.div
              whileHover={shouldReduceMotion ? {} : { y: -1, scale: 1.015 }}
              whileTap={shouldReduceMotion ? {} : { scale: 0.97 }}
              transition={{ duration: 0.15 }}
            >
              <Link
                className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[#E9500E] px-4.5 text-sm font-semibold text-white shadow-xs transition-colors duration-200 hover:bg-[#D9470A] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-orange-200"
                data-track="header-start-free-click"
                href={startFreeHref}
              >
                Start Free
              </Link>
            </motion.div>

            <motion.div
              whileHover={shouldReduceMotion ? {} : { y: -1, scale: 1.015 }}
              whileTap={shouldReduceMotion ? {} : { scale: 0.97 }}
              transition={{ duration: 0.15 }}
            >
              <Link
                className="group inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-[#0F172A] shadow-2xs transition-colors duration-200 hover:border-slate-400 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-slate-200"
                data-track="login-click"
                href={loginHref}
              >
                <LogIn className="h-4 w-4 text-slate-700 transition-colors group-hover:text-slate-900" />
                <span>Login</span>
              </Link>
            </motion.div>
          </div>

          <div className="flex items-center gap-2.5 lg:hidden">
            <motion.div
              whileHover={shouldReduceMotion ? {} : { scale: 1.02 }}
              whileTap={shouldReduceMotion ? {} : { scale: 0.97 }}
              transition={{ duration: 0.15 }}
            >
              <Link
                className="group inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs sm:text-sm font-semibold text-[#0F172A] shadow-2xs transition hover:bg-slate-50"
                data-track="login-click-mobile"
                href={loginHref}
              >
                <LogIn className="h-3.5 w-3.5 text-slate-700" />
                <span>Login</span>
              </Link>
            </motion.div>

            <motion.button
              ref={menuButtonRef}
              whileHover={shouldReduceMotion ? {} : { scale: 1.05 }}
              whileTap={shouldReduceMotion ? {} : { scale: 0.95 }}
              aria-controls="mobile-marketing-menu"
              aria-expanded={menuOpen}
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-800 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-orange-100"
              onClick={() => setMenuOpen((current) => !current)}
              type="button"
            >
              <AnimatePresence mode="wait" initial={false}>
                {menuOpen ? (
                  <motion.span
                    key="close"
                    initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, rotate: -45, scale: 0.8 }}
                    animate={{ opacity: 1, rotate: 0, scale: 1 }}
                    exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, rotate: 45, scale: 0.8 }}
                    transition={{ duration: 0.15 }}
                  >
                    <X className="h-5 w-5" />
                  </motion.span>
                ) : (
                  <motion.span
                    key="menu"
                    initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, rotate: 45, scale: 0.8 }}
                    animate={{ opacity: 1, rotate: 0, scale: 1 }}
                    exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, rotate: -45, scale: 0.8 }}
                    transition={{ duration: 0.15 }}
                  >
                    <Menu className="h-5 w-5" />
                  </motion.span>
                )}
              </AnimatePresence>
              <span className="sr-only">{menuOpen ? "Close menu" : "Open menu"}</span>
            </motion.button>
          </div>
        </div>
      </motion.header>

      <AnimatePresence>
        {menuOpen ? (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 0 } }}
            transition={{ duration: 0.25 }}
            className="fixed inset-0 z-50 bg-slate-950/40 backdrop-blur-xs lg:hidden"
          >
            <button
              aria-label="Close menu overlay"
              className="absolute inset-0 cursor-default"
              onClick={() => setMenuOpen(false)}
              type="button"
            />
            <motion.div
              ref={dialogRef}
              initial={shouldReduceMotion ? { opacity: 0 } : { x: "100%" }}
              animate={shouldReduceMotion ? { opacity: 1 } : { x: 0 }}
              exit={shouldReduceMotion ? { opacity: 0, transition: { duration: 0 } } : { x: "100%", transition: { duration: 0 } }}
              transition={{ duration: 0.3, ease: [0.32, 0.72, 0, 1] }}
              className="absolute inset-y-0 right-0 z-50 flex h-[100dvh] w-[88vw] max-w-[380px] sm:max-w-[400px] flex-col overflow-y-auto bg-white p-5 shadow-2xl"
              id="mobile-marketing-menu"
              role="dialog"
              aria-modal="true"
              aria-label="Marketing menu"
            >
              <div className="flex items-center justify-between pb-4 border-b border-slate-100">
                <Link href="/" onClick={() => setMenuOpen(false)}>
                  <img
                    src="/logo_transparent.png"
                    alt="BrickOps"
                    className="h-9 sm:h-10 w-auto object-contain"
                  />
                </Link>
                <motion.button
                  ref={closeButtonRef}
                  whileTap={shouldReduceMotion ? {} : { scale: 0.93 }}
                  className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-orange-100"
                  onClick={() => setMenuOpen(false)}
                  type="button"
                  aria-label="Close menu"
                >
                  <X className="h-5 w-5" />
                  <span className="sr-only">Close menu</span>
                </motion.button>
              </div>

              <motion.div
                variants={navListVariants}
                initial="hidden"
                animate="show"
                className="mt-2 divide-y divide-slate-100 flex-1 overflow-y-auto"
              >
                {navigation.map((group) =>
                  group.label !== "Product" && group.items?.length ? (
                    <motion.div key={group.label} variants={navItemVariants} className="py-0.5">
                      <button
                        aria-expanded={Boolean(openMobileGroups[group.label])}
                        className="flex min-h-[54px] w-full items-center justify-between px-1 text-left text-[15px] font-semibold text-slate-900 focus-visible:outline-none"
                        onClick={() => setOpenMobileGroups((current) => ({ ...current, [group.label]: !current[group.label] }))}
                        type="button"
                      >
                        <span>{group.label}</span>
                        <ChevronDown className={`h-4.5 w-4.5 text-slate-500 transition-transform duration-200 ${openMobileGroups[group.label] ? "rotate-180" : ""}`} />
                      </button>
                      <AnimatePresence>
                        {openMobileGroups[group.label] ? (
                          <motion.div
                            initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: "auto" }}
                            exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
                            transition={{ duration: 0.2 }}
                            className="space-y-1 overflow-hidden pb-2 pl-3"
                          >
                            {group.items.map((item) => (
                              <Link
                                className="block rounded-lg px-3 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-slate-50 hover:text-slate-900"
                                href={item.href}
                                key={item.label}
                                onClick={() => setMenuOpen(false)}
                              >
                                {item.label}
                              </Link>
                            ))}
                          </motion.div>
                        ) : null}
                      </AnimatePresence>
                    </motion.div>
                  ) : (
                    <motion.div key={group.label} variants={navItemVariants} className="py-0.5">
                      <Link
                        className="flex min-h-[54px] w-full items-center justify-between px-1 text-[15px] font-semibold text-slate-900 focus-visible:outline-none"
                        href={group.label === "Product" ? "#features" : group.href ?? "#"}
                        onClick={() => setMenuOpen(false)}
                      >
                        <span>{group.label}</span>
                        <ChevronRight className="h-4.5 w-4.5 text-slate-400" />
                      </Link>
                    </motion.div>
                  )
                )}
              </motion.div>

              <motion.div
                variants={navListVariants}
                initial="hidden"
                animate="show"
                className="mt-auto flex flex-col gap-2.5 pt-4 border-t border-slate-100"
              >
                <motion.a
                  variants={navItemVariants}
                  whileHover={shouldReduceMotion ? {} : { scale: 1.015 }}
                  whileTap={shouldReduceMotion ? {} : { scale: 0.97 }}
                  href={watchDemoHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group flex min-h-[48px] w-full items-center justify-center gap-2.5 rounded-xl bg-[#0B132B] px-4 text-sm font-semibold text-white shadow-xs transition hover:bg-[#131F42]"
                  onClick={() => setMenuOpen(false)}
                >
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#E50914] text-white shadow-2xs">
                    <Play className="ml-0.5 h-2.5 w-2.5 fill-current" />
                  </span>
                  <span>Watch Demo</span>
                </motion.a>

                <motion.div variants={navItemVariants}>
                  <Link
                    className="flex min-h-[48px] w-full items-center justify-center rounded-xl border border-slate-300 bg-white px-5 text-sm font-semibold text-[#0F172A] hover:bg-slate-50"
                    href={demoHref}
                    onClick={() => setMenuOpen(false)}
                  >
                    Book Demo
                  </Link>
                </motion.div>

                <motion.div variants={navItemVariants}>
                  <Link
                    className="flex min-h-[48px] w-full items-center justify-center rounded-xl bg-[#E9500E] px-5 text-sm font-semibold text-white hover:bg-[#D9470A]"
                    href={startFreeHref}
                    onClick={() => setMenuOpen(false)}
                  >
                    Start Free
                  </Link>
                </motion.div>

                <Link
                  className="sr-only"
                  href={loginHref}
                  onClick={() => setMenuOpen(false)}
                >
                  Customer Login
                </Link>
              </motion.div>
            </motion.div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </>
  );
}


