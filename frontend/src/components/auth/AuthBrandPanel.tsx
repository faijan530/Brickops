import { ReactNode } from "react";

type BrandFeature = {
  title: string;
  description: string;
  icon: ReactNode;
};

export function AuthBrandPanel({
  badge,
  title,
  highlight,
  subtitle,
  features,
  footer
}: {
  badge?: string;
  title: string;
  highlight?: string;
  subtitle: string;
  features: BrandFeature[];
  footer: string;
}) {
  return (
    <aside className="relative flex h-full flex-col justify-between rounded-[22px] sm:rounded-[26px] bg-[#0A1124] p-7 text-white lg:p-8 xl:p-9 select-none">
      {/* Top and middle brand content */}
      <div className="relative z-10 flex flex-col">
        {/* Logo */}
        <div className="flex items-center">
          <img
            src="/logo_dark_bg.png"
            alt="BrickOps Logo"
            className="h-10 w-auto object-contain sm:h-11"
          />
        </div>

        {/* Product Badge */}
        {badge ? (
          <div className="mt-7">
            <span className="inline-flex items-center rounded-xl border border-[#E9500E]/40 bg-[#E9500E]/10 px-3.5 py-1.5 text-xs font-medium text-[#FF7A3D]">
              {badge}
            </span>
          </div>
        ) : null}

        {/* Welcome Heading */}
        <div className="mt-5">
          <h2 className="text-[34px] font-bold leading-[1.12] tracking-tight text-white lg:text-[38px] xl:text-[42px]">
            Welcome back<br />
            to <span className="text-[#E9500E]">BrickOps</span>
          </h2>
          <p className="mt-3 max-w-[34ch] text-sm text-slate-300/90 leading-relaxed xl:text-[15px]">
            {subtitle}
          </p>
        </div>

        {/* Operational Benefits - Compact Single Column */}
        <ul className="mt-7 space-y-3.5 xl:space-y-4">
          {features.map((feature) => (
            <li className="flex items-start gap-3.5" key={feature.title}>
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E9500E] text-white shadow-sm">
                {feature.icon}
              </span>
              <div className="min-w-0 pt-0.5">
                <span className="block text-[14px] font-semibold text-white leading-snug">
                  {feature.title}
                </span>
                <span className="block text-[12px] text-slate-300/80 leading-normal mt-0.5 xl:text-[13px]">
                  {feature.description}
                </span>
              </div>
            </li>
          ))}
        </ul>
      </div>

      {/* Security Message Bottom Surface */}
      <div className="relative z-10 mt-8 pt-4">
        <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.04] p-3.5 backdrop-blur-sm">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/10 text-slate-300">
            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
            </svg>
          </span>
          <p className="text-[12px] text-slate-300/90 leading-snug xl:text-[12.5px]">
            {footer}
          </p>
        </div>
      </div>
    </aside>
  );
}
