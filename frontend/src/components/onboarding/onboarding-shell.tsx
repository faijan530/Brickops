"use client";

import { ReactNode } from "react";

type ShellProps = {
  children: ReactNode;
  title: string;
  subtitle: string;
  trustPoints: string[];
  footerNote: string;
  fullHeight?: boolean;
};

type PointItem = {
  title: string;
  icon: ReactNode;
  description: string;
};

export function OnboardingShell({ children, title, subtitle, trustPoints, footerNote, fullHeight = true }: ShellProps) {
  const points: PointItem[] = trustPoints.map((point) => ({
    title: point,
    icon: iconForPoint(point),
    description: descriptionForPoint(point)
  }));

  return (
    <main className="min-h-screen bg-[#F8FAFC] p-3 sm:p-6">
      <div className={`mx-auto grid max-w-[1400px] gap-4 rounded-[28px] bg-white shadow-[0_20px_60px_rgba(15,23,42,0.08)] lg:grid-cols-[35%_65%] lg:gap-6 lg:p-4 ${fullHeight ? "min-h-[calc(100vh-1.5rem)]" : ""}`}>
        <aside className="relative overflow-hidden rounded-[24px] bg-[#1E293B] p-6 text-white sm:p-8 lg:p-9">
          <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(15,23,42,0.72),rgba(15,23,42,0.9)),radial-gradient(circle_at_92%_14%,rgba(194,65,12,0.3),transparent_55%),radial-gradient(circle_at_8%_90%,rgba(37,99,235,0.16),transparent_55%)]" />
          <div className="absolute inset-0 opacity-[0.07] [background-image:linear-gradient(transparent_96%,rgba(255,255,255,0.18)_96%),linear-gradient(90deg,transparent_96%,rgba(255,255,255,0.18)_96%)] [background-size:44px_44px]" />

          <div className="relative z-10 flex h-full flex-col animate-[fadeIn_.45s_ease-out]">
            <p className="text-4xl font-semibold tracking-tight sm:text-[2.65rem]">
              Brick<span className="text-[#C2410C]">Ops</span>
              <span className="align-top text-sm sm:text-base">TM</span>
            </p>
            <h1 className="mt-8 max-w-[12ch] text-[32px] font-semibold leading-[1.05] sm:text-[40px] lg:text-[48px] xl:text-[54px]">{title}</h1>
            <p className="mt-5 max-w-[32ch] text-[17px] leading-8 text-slate-300">{subtitle}</p>

            <ul className="mt-8 space-y-4">
              {points.map((point) => (
                <li className="group flex items-start gap-3.5 transition duration-200 hover:translate-x-0.5" key={point.title}>
                  <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-[#C2410C] text-white shadow-[0_6px_14px_rgba(194,65,12,0.3)] transition group-hover:shadow-[0_8px_18px_rgba(194,65,12,0.34)]">
                    {point.icon}
                  </span>
                  <span>
                    <span className="block  text-[1.14rem] font-semibold leading-tight text-slate-100">{point.title}</span>
                    <span className="mt-1 block text-[0.96rem] leading-6 text-slate-300">{point.description}</span>
                  </span>
                </li>
              ))}
            </ul>

            <div className="mt-auto rounded-2xl border border-white/15 bg-white/[0.08] p-4 backdrop-blur-sm">
              <div className="flex items-start gap-3">
                <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/10 text-[#C2410C]">
                  <ShieldIcon className="h-5 w-5" />
                </span>
                <p className="text-[0.92rem] leading-6 text-slate-100">{footerNote}</p>
              </div>
            </div>
          </div>
        </aside>

        <section className="rounded-[24px] bg-white p-4 sm:p-6 lg:p-8">{children}</section>
      </div>
    </main>
  );
}

function iconForPoint(point: string): ReactNode {
  const p = point.toLowerCase();
  if (p.includes("production")) return <TrendIcon className="h-6 w-6" />;
  if (p.includes("stock")) return <BoxIcon className="h-6 w-6" />;
  if (p.includes("dispatch")) return <TruckIcon className="h-6 w-6" />;
  if (p.includes("multi-plant") || p.includes("multi")) return <FactoryIcon className="h-6 w-6" />;
  if (p.includes("offline")) return <CloudOffIcon className="h-6 w-6" />;
  if (p.includes("secure")) return <ShieldIcon className="h-6 w-6" />;
  if (p.includes("insight")) return <ChartIcon className="h-6 w-6" />;
  return <CheckIcon className="h-6 w-6" />;
}

function descriptionForPoint(point: string): string {
  const p = point.toLowerCase();
  if (p.includes("production")) return "Track every batch in real-time";
  if (p.includes("stock")) return "Accurate inventory at your fingertips";
  if (p.includes("dispatch")) return "Seamless delivery and billing";
  if (p.includes("multi-plant") || p.includes("multi")) return "Manage single or multiple plants";
  if (p.includes("offline")) return "Works even in low internet areas";
  if (p.includes("secure")) return "Your data is private and isolated";
  if (p.includes("insight")) return "Track operations with confidence";
  return "Built for reliable day-to-day operations";
}

function IconBase({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
      {children}
    </svg>
  );
}

function TrendIcon({ className }: { className?: string }) {
  return <IconBase className={className}><path d="M4 16l5-5 3 3 7-7" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" /><path d="M14 7h5v5" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" /></IconBase>;
}
function BoxIcon({ className }: { className?: string }) {
  return <IconBase className={className}><path d="M3 8 12 3l9 5-9 5-9-5Z" stroke="currentColor" strokeLinejoin="round" strokeWidth="1.8" /><path d="M3 8v8l9 5 9-5V8" stroke="currentColor" strokeLinejoin="round" strokeWidth="1.8" /></IconBase>;
}
function TruckIcon({ className }: { className?: string }) {
  return <IconBase className={className}><path d="M3 7h11v8H3zM14 10h4l3 3v2h-7z" stroke="currentColor" strokeLinejoin="round" strokeWidth="1.8" /><circle cx="7" cy="17" r="1.5" stroke="currentColor" strokeWidth="1.8" /><circle cx="17" cy="17" r="1.5" stroke="currentColor" strokeWidth="1.8" /></IconBase>;
}
function FactoryIcon({ className }: { className?: string }) {
  return <IconBase className={className}><path d="M3 20V9l5 3V9l5 3V6h8v14H3Z" stroke="currentColor" strokeLinejoin="round" strokeWidth="1.8" /></IconBase>;
}
function CloudOffIcon({ className }: { className?: string }) {
  return <IconBase className={className}><path d="M4 4l16 16" stroke="currentColor" strokeLinecap="round" strokeWidth="1.8" /><path d="M8.5 18H7a4 4 0 1 1 1.1-7.9A5 5 0 0 1 18 11a3 3 0 0 1-1 5.8" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" /></IconBase>;
}
function ShieldIcon({ className }: { className?: string }) {
  return <IconBase className={className}><path d="M12 3 5 6v6c0 4.5 2.8 7.4 7 9 4.2-1.6 7-4.5 7-9V6l-7-3Z" stroke="currentColor" strokeLinejoin="round" strokeWidth="1.8" /></IconBase>;
}
function ChartIcon({ className }: { className?: string }) {
  return <IconBase className={className}><path d="M4 19V5M4 19h16" stroke="currentColor" strokeLinecap="round" strokeWidth="1.8" /><path d="M8 15v-4M12 15V8M16 15v-6" stroke="currentColor" strokeLinecap="round" strokeWidth="1.8" /></IconBase>;
}
function CheckIcon({ className }: { className?: string }) {
  return <IconBase className={className}><path d="m5 12 4 4 10-10" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" /></IconBase>;
}
