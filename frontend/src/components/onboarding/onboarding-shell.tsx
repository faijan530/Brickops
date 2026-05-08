"use client";

import { ReactNode } from "react";

type ShellProps = {
  children: ReactNode;
  title: string;
  subtitle: string;
  trustPoints: string[];
  footerNote: string;
};

export function OnboardingShell({ children, title, subtitle, trustPoints, footerNote }: ShellProps) {
  return (
    <main className="min-h-screen bg-[#F8FAFC] p-3 sm:p-6">
      <div className="mx-auto grid min-h-[calc(100vh-1.5rem)] max-w-[1400px] gap-4 rounded-[28px] bg-white shadow-[0_20px_60px_rgba(15,23,42,0.08)] lg:grid-cols-[420px_1fr] lg:gap-6 lg:p-4">
        <aside className="relative overflow-hidden rounded-[24px] bg-[#1E293B] p-6 text-white sm:p-8 lg:p-10">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(194,65,12,0.35),transparent_55%),radial-gradient(circle_at_bottom_left,rgba(37,99,235,0.2),transparent_55%)]" />
          <div className="relative z-10 flex h-full flex-col">
            <p className="text-3xl font-semibold tracking-tight">
              Brick<span className="text-[#C2410C]">Ops</span>
              <span className="align-top text-base">™</span>
            </p>
            <h1 className="mt-8 text-4xl font-semibold leading-tight">{title}</h1>
            <p className="mt-4 max-w-sm text-lg text-slate-200">{subtitle}</p>

            <ul className="mt-8 space-y-3">
              {trustPoints.map((point) => (
                <li className="flex items-start gap-3 text-base text-slate-100" key={point}>
                  <span aria-hidden className="mt-1 inline-block h-2.5 w-2.5 rounded-full bg-[#C2410C]" />
                  <span>{point}</span>
                </li>
              ))}
            </ul>

            <div className="mt-auto rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur">
              <p className="text-sm text-slate-100">{footerNote}</p>
            </div>
          </div>
        </aside>

        <section className="rounded-[24px] bg-white p-4 sm:p-6 lg:p-8">{children}</section>
      </div>
    </main>
  );
}

