import type { Metadata } from "next";
import type { ReactNode } from "react";
import { marketingMetadata } from "@/lib/seo/site";

export const metadata: Metadata = marketingMetadata;

export default function MarketingLayout({ children }: { children: ReactNode }) {
  return (
    <div className="public-marketing-site overflow-x-clip bg-slate-50 text-slate-900">
      {children}
    </div>
  );
}
