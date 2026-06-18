"use client";

import { useState } from "react";
import type { RoleProfile } from "@/modules/marketing/types";
import { MarketingImageFrame } from "./MarketingImageFrame";

export function RoleBenefits({ roles }: { roles: RoleProfile[] }) {
  const [activeId, setActiveId] = useState(roles[0]?.id);
  const activeRole = roles.find((role) => role.id === activeId) ?? roles[0];

  return (
    <>
      <div className="hidden gap-8 lg:grid lg:grid-cols-[280px_1fr]">
        <div className="space-y-2 rounded-[28px] border border-slate-200 bg-white p-4">
          {roles.map((role) => {
            const active = role.id === activeRole.id;
            return (
              <button
                aria-pressed={active}
                className={`flex min-h-14 w-full items-center justify-between rounded-2xl border px-4 py-3 text-left transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-orange-100 ${
                  active ? "border-[#C2410C] bg-orange-50 text-[#0F172A]" : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
                }`}
                data-track={`role-${role.id}`}
                key={role.id}
                onClick={() => setActiveId(role.id)}
                type="button"
              >
                <span className="text-sm font-semibold">{role.label}</span>
              </button>
            );
          })}
        </div>

        <div className="rounded-[28px] border border-slate-200 bg-white p-6">
          <div className="grid gap-8 xl:grid-cols-[0.92fr_1.08fr]">
            <div>
              <h3 className="text-3xl font-semibold tracking-tight text-[#0F172A]">{activeRole.label}</h3>
              <p className="mt-4 text-base leading-7 text-slate-600">{activeRole.description}</p>
              <ul className="mt-6 space-y-3">
                {activeRole.benefits.map((benefit) => (
                  <li className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-medium text-slate-700" key={benefit}>
                    {benefit}
                  </li>
                ))}
              </ul>
            </div>
            <MarketingImageFrame screenshot={activeRole.screenshot} />
          </div>
        </div>
      </div>

      <div className="space-y-4 lg:hidden">
        {roles.map((role) => (
          <details className="rounded-[24px] border border-slate-200 bg-white p-5" key={role.id}>
            <summary className="cursor-pointer list-none text-lg font-semibold text-[#0F172A] focus-visible:outline-none">
              {role.label}
            </summary>
            <p className="mt-4 text-base leading-7 text-slate-600">{role.description}</p>
            <ul className="mt-4 space-y-3">
              {role.benefits.map((benefit) => (
                <li className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-medium text-slate-700" key={benefit}>
                  {benefit}
                </li>
              ))}
            </ul>
            <div className="mt-5">
              <MarketingImageFrame screenshot={role.screenshot} />
            </div>
          </details>
        ))}
      </div>
    </>
  );
}
