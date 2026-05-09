import Link from "next/link";
import { ReactNode } from "react";
import { AuthBrandPanel } from "@/components/auth/AuthBrandPanel";
import { AuthCard } from "@/components/auth/AuthCard";
import { AuthFooter } from "@/components/auth/AuthFooter";
import { AuthHeader } from "@/components/auth/AuthHeader";
import { AuthLayout } from "@/components/auth/AuthLayout";
import { AuthTrustIndicators } from "@/components/auth/AuthTrustIndicators";

export default function HomePage() {
  return (
    <AuthLayout
      left={
        <AuthBrandPanel
          badge="All-in-one ERP Platform"
          features={[
            { title: "Production Tracking", description: "Track every batch in real-time", icon: <TrendIcon /> },
            { title: "Inventory Management", description: "Accurate stock at your fingertips", icon: <BoxIcon /> },
            { title: "Dispatch & Billing", description: "Seamless delivery and billing", icon: <TruckIcon /> },
            { title: "Offline Ready", description: "Works even in low internet", icon: <OfflineIcon /> },
            { title: "Multi-Plant Support", description: "Manage single or multiple plants", icon: <FactoryIcon /> }
          ]}
          footer="Your data is secure and isolated with enterprise-grade controls."
          stats={[
            { label: "Factories Trust Us", value: "500+", icon: <UsersIcon /> },
            { label: "Uptime & Reliability", value: "99.9%", icon: <ShieldIcon /> },
            { label: "Customer Support", value: "24/7", icon: <SupportIcon /> }
          ]}
          subtitle="Production, inventory, dispatch, billing and multi-plant management - in one platform."
          title="Modern ERP for Brick Factory Operations"
        />
      }
      right={
        <AuthCard fullHeight>
          <AuthHeader eyebrow="Welcome to BrickOps" subtitle="Login to your workspace or create a new BrickOps account." title="Get Started" />
          <div className="space-y-4 border-t border-slate-200 pt-6">
            <Link className="onboard-btn-primary flex w-full items-center justify-between px-6" href="/register">
              <span>Create Account</span>
              <span aria-hidden>→</span>
            </Link>
            <Link className="flex h-[56px] w-full items-center justify-between rounded-xl border border-slate-300 px-6 text-xl font-semibold text-[#0F172A] transition hover:bg-slate-50" href="/login">
              <span>Login to Your Account</span>
              <span aria-hidden>→</span>
            </Link>
          </div>
          <div className="mt-5">
            <AuthTrustIndicators items={["Setup in less than 2 minutes", "Secure tenant-isolated data", "Mobile and offline friendly"]} />
          </div>
          <AuthFooter>
            <div className="flex items-center justify-between text-base">
              <p>Your data is secure with enterprise-grade security and isolation.</p>
              <p className="font-semibold text-slate-700">ISO 27001</p>
            </div>
          </AuthFooter>
        </AuthCard>
      }
    />
  );
}

function SvgBase({ children }: { children: ReactNode }) {
  return <svg className="h-6 w-6 text-white" fill="none" viewBox="0 0 24 24">{children}</svg>;
}
function TrendIcon() { return <SvgBase><path d="M4 16l5-5 3 3 7-7M14 7h5v5" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" /></SvgBase>; }
function BoxIcon() { return <SvgBase><path d="M3 8 12 3l9 5-9 5-9-5Zm0 0v8l9 5 9-5V8" stroke="currentColor" strokeLinejoin="round" strokeWidth="1.8" /></SvgBase>; }
function TruckIcon() { return <SvgBase><path d="M3 7h11v8H3zM14 10h4l3 3v2h-7zM7 17h0M17 17h0" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" /></SvgBase>; }
function OfflineIcon() { return <SvgBase><path d="M4 4l16 16M8.5 18H7a4 4 0 1 1 1.1-7.9A5 5 0 0 1 18 11a3 3 0 0 1-1 5.8" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" /></SvgBase>; }
function FactoryIcon() { return <SvgBase><path d="M3 20V9l5 3V9l5 3V6h8v14H3Z" stroke="currentColor" strokeLinejoin="round" strokeWidth="1.8" /></SvgBase>; }
function UsersIcon() { return <SvgBase><path d="M8 12a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm8 1a2.5 2.5 0 1 0 0-5M3 19c1.3-2.7 3.2-4 5-4s3.7 1.3 5 4M14 19c.8-1.7 2-2.5 3.5-2.5S20.2 17.3 21 19" stroke="currentColor" strokeLinecap="round" strokeWidth="1.8" /></SvgBase>; }
function ShieldIcon() { return <SvgBase><path d="M12 3 5 6v6c0 4.5 2.8 7.4 7 9 4.2-1.6 7-4.5 7-9V6l-7-3Z" stroke="currentColor" strokeLinejoin="round" strokeWidth="1.8" /></SvgBase>; }
function SupportIcon() { return <SvgBase><path d="M4 12a8 8 0 1 1 16 0v4a2 2 0 0 1-2 2h-2v-6h4M4 12v4a2 2 0 0 0 2 2h2v-6H4" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" /></SvgBase>; }
