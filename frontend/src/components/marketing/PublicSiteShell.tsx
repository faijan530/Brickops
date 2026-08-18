import Link from "next/link";
import type { ReactNode } from "react";
import { MessageCircle } from "lucide-react";
import { MarketingHeader } from "./MarketingHeader";
import { publicNavigation } from "@/modules/marketing/public-content";
import { siteConfig } from "@/lib/seo/site";

const siteNavigation = publicNavigation.map((group) =>
  group.label === "Solutions" ? { label: "For Your Team", href: "/#for-roles" } : group
);

export function PublicSiteShell({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-white text-[#14213A]">
      <MarketingHeader navigation={siteNavigation} demoHref={siteConfig.demoHref} loginHref={siteConfig.loginHref} />
      {children}
      <footer className="border-t border-slate-200 bg-[#0F1B33] text-slate-200">
        <div className="mx-auto grid w-full max-w-[1240px] gap-10 px-4 py-12 sm:px-6 md:grid-cols-[1.4fr_1fr_1fr] lg:px-8">
          <div>
            <Link href="/" className="text-2xl font-bold text-white">Brick<span className="text-orange-400">Ops</span></Link>
            <p className="mt-2 text-sm font-semibold text-slate-300">by JASIQ Labs</p>
            <p className="mt-4 max-w-md text-sm leading-6 text-slate-400">Operations software for brick manufacturers to manage production, materials, stock, sales, payments, labour, expenses and management reporting.</p>
          </div>
          <div>
            <h2 className="text-sm font-semibold uppercase tracking-wider text-white">Product</h2>
            <div className="mt-4 space-y-3 text-sm text-slate-400">
              <Link className="block hover:text-white" href="/features">Features</Link>
              <Link className="block hover:text-white" href="/pricing">Pricing</Link>
              <Link className="block hover:text-white" href="/book-demo">Book a Free Demo</Link>
              <Link className="block hover:text-white" href="/login">Customer Login</Link>
            </div>
          </div>
          <div>
            <h2 className="text-sm font-semibold uppercase tracking-wider text-white">Company</h2>
            <div className="mt-4 space-y-3 text-sm text-slate-400">
              <Link className="block hover:text-white" href="/about">About</Link>
              <Link className="block hover:text-white" href="/contact">Contact</Link>
              <Link className="block hover:text-white" href="/privacy">Privacy</Link>
              <Link className="block hover:text-white" href="/terms">Terms</Link>
            </div>
          </div>
        </div>
        <div className="border-t border-white/10">
          <div className="mx-auto flex w-full max-w-[1240px] flex-col justify-between gap-3 px-4 py-5 text-xs text-slate-500 sm:flex-row sm:px-6 lg:px-8">
            <span>© {new Date().getFullYear()} JASIQ Labs Private Limited. All rights reserved.</span>
            <span>BrickOps by JASIQ Labs</span>
          </div>
        </div>
      </footer>
      {siteConfig.isWhatsappConfigured ? (
        <a href={siteConfig.whatsappHref} target="_blank" rel="noreferrer" aria-label="Chat with BrickOps on WhatsApp" className="fixed bottom-5 right-5 z-40 inline-flex h-14 w-14 items-center justify-center rounded-full bg-emerald-600 text-white shadow-xl transition hover:bg-emerald-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-emerald-200">
          <MessageCircle className="h-6 w-6" />
        </a>
      ) : null}
    </div>
  );
}
