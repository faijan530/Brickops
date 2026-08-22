import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowRight, MessageCircle } from "lucide-react";
import { MarketingHeader } from "./MarketingHeader";
import { publicNavigation } from "@/modules/marketing/public-content";
import { siteConfig } from "@/lib/seo/site";

const siteNavigation = publicNavigation.filter((group) => group.label !== "Solutions");

export const publicLegalNavigation = [
  { label: "About", href: "/about" },
  { label: "Contact Us", href: "/contact" },
  { label: "Privacy Policy", href: "/privacy" },
  { label: "Terms & Conditions", href: "/terms" },
  { label: "Cancellation & Refund Policy", href: "/refund-policy" },
  { label: "Shipping & Delivery Policy", href: "/shipping-policy" }
] as const;

export function PublicSiteShell({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-white text-[#14213A]">
      <MarketingHeader navigation={siteNavigation} demoHref={siteConfig.demoHref} loginHref={siteConfig.loginHref} />
      {children}
      <footer className="border-t border-white/10 bg-[#09162B] text-slate-200">
        <div className="mx-auto grid w-full max-w-[1280px] gap-10 px-4 py-12 sm:px-6 md:grid-cols-2 lg:grid-cols-[1.45fr_0.75fr_0.9fr_1fr] lg:px-8 lg:py-14">
          <div>
            <Link href="/" className="inline-flex min-h-11 items-center text-2xl font-bold tracking-[-0.04em] text-white">Brick<span className="text-orange-400">Ops</span></Link>
            <p className="mt-1 text-sm font-semibold text-slate-300">A product of JASIQ Labs Private Limited</p>
            <p className="mt-5 max-w-md text-sm leading-6 text-slate-400">Operations software built around the daily work of brick manufacturers — production, materials, stock, sales, payments, labour, expenses and reporting.</p>
            <div className="mt-6 inline-flex items-center gap-2 rounded-full border border-emerald-400/20 bg-emerald-400/10 px-3 py-2 text-xs font-semibold text-emerald-300"><span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />Paid plans · configurable trial days</div>
          </div>

          <div>
            <h2 className="text-xs font-bold uppercase tracking-[0.16em] text-white">Product</h2>
            <div className="mt-5 space-y-3 text-sm text-slate-400">
              <Link className="block transition hover:text-white" href="/features">Features</Link>
              <Link className="block transition hover:text-white" href="/#how-it-works">How It Works</Link>
              <Link className="block transition hover:text-white" href="/pricing">Pricing</Link>
              <Link className="block transition hover:text-white" href="/pricing">Plans &amp; Trials</Link>
            </div>
          </div>

          <div>
            <h2 className="text-xs font-bold uppercase tracking-[0.16em] text-white">Company &amp; Legal</h2>
            <div className="mt-5 space-y-3 text-sm text-slate-400">
              {publicLegalNavigation.map((item) => <Link key={item.href} className="block transition hover:text-white" href={item.href}>{item.label}</Link>)}
            </div>
          </div>

          <div>
            <h2 className="text-xs font-bold uppercase tracking-[0.16em] text-white">Get started</h2>
            <p className="mt-5 text-sm leading-6 text-slate-400">Choose a paid plan and use its configured trial when available, or book a free walkthrough before setup.</p>
            <div className="mt-5 grid gap-2">
              <Link href="/pricing" className="inline-flex min-h-11 items-center justify-between rounded-xl bg-[#E9500E] px-4 text-sm font-semibold text-white transition hover:bg-orange-700">View Plans &amp; Trials <ArrowRight className="h-4 w-4" /></Link>
              <Link href="/book-demo" className="inline-flex min-h-11 items-center justify-center rounded-xl border border-white/15 px-4 text-sm font-semibold text-slate-200 transition hover:bg-white/5 hover:text-white">Book a Free Demo</Link>
              <Link href="/login" className="inline-flex min-h-11 items-center justify-center text-sm font-semibold text-slate-400 transition hover:text-white">Customer Login</Link>
            </div>
          </div>
        </div>

        <div className="border-t border-white/10">
          <div className="mx-auto flex w-full max-w-[1280px] flex-col justify-between gap-3 px-4 py-5 text-xs text-slate-500 sm:flex-row sm:px-6 lg:px-8">
            <span>© {new Date().getFullYear()} JASIQ Labs Private Limited. All rights reserved.</span>
            <span>BrickOps by JASIQ Labs · Built for Bricks manufacturing operations</span>
          </div>
        </div>
      </footer>
      {siteConfig.isWhatsappConfigured ? (
        <a
          href={siteConfig.whatsappHref}
          target="_blank"
          rel="noreferrer"
          aria-label="Chat with BrickOps on WhatsApp"
          className="fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-40 flex items-center gap-3 transition-all duration-200 hover:scale-105 focus-visible:outline-none group [body[data-mobile-menu-open=true]_&]:hidden [body[data-mobile-menu-open=true]_&]:pointer-events-none"
        >
          {/* Tooltip badge — visible on hover only */}
          <span className="opacity-0 translate-x-2 pointer-events-none group-hover:opacity-100 group-hover:translate-x-0 transition-all duration-200 hidden sm:inline-flex items-center rounded-xl bg-[#0F1B33] px-3.5 py-2 text-xs font-bold text-white shadow-xl border border-slate-700/80 whitespace-nowrap">
            Chat on WhatsApp
          </span>
          {/* Compact WhatsApp Button on mobile (44px mobile, 52px sm, 64px lg) */}
          <span className="flex h-11 w-11 sm:h-13 sm:w-13 lg:h-16 lg:w-16 items-center justify-center rounded-full bg-[#25D366] text-white shadow-[0_6px_20px_rgba(37,211,102,0.45),0_0_15px_rgba(233,80,14,0.25)] ring-2 sm:ring-4 ring-white/90 transition-all duration-200 group-hover:shadow-[0_14px_36px_rgba(37,211,102,0.75),0_0_25px_rgba(233,80,14,0.45)] group-hover:bg-[#20bd5a] flex-none">
            <svg
              className="h-6 w-6 sm:h-7 sm:w-7 lg:h-9 lg:w-9 fill-white"
              viewBox="0 0 24 24"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
            >
              <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.501-.669-.51l-.57-.01c-.198 0-.52.074-.792.372s-1.04 1.016-1.04 2.479 1.065 2.876 1.213 3.074c.149.198 2.095 3.2 5.076 4.487.709.306 1.263.489 1.694.626.712.226 1.36.194 1.872.118.571-.085 1.758-.719 2.006-1.413.248-.695.248-1.29.173-1.414-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L0 24l6.335-1.662a11.87 11.87 0 005.71 1.454h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
            </svg>
          </span>
        </a>
      ) : null}
    </div>
  );
}
