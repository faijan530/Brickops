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
        <a href={siteConfig.whatsappHref} target="_blank" rel="noreferrer" aria-label="Chat with BrickOps on WhatsApp" className="fixed bottom-5 right-5 z-40 inline-flex h-14 w-14 items-center justify-center rounded-full bg-emerald-600 text-white shadow-xl transition hover:-translate-y-0.5 hover:bg-emerald-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-emerald-200">
          <MessageCircle className="h-6 w-6" />
        </a>
      ) : null}
    </div>
  );
}
