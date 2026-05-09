import { ReactNode } from "react";

type BrandFeature = {
  title: string;
  description: string;
  icon: ReactNode;
};

type BrandStat = {
  label: string;
  value: string;
  icon: ReactNode;
};

export function AuthBrandPanel({
  badge,
  title,
  highlight,
  subtitle,
  features,
  footer,
  stats
}: {
  badge?: string;
  title: string;
  highlight?: string;
  subtitle: string;
  features: BrandFeature[];
  footer: string;
  stats?: BrandStat[];
}) {
  return (
    <aside className="relative h-full overflow-hidden rounded-[26px] bg-[#0F172A] p-6 text-white sm:p-9">
      <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(2,6,23,0.7),rgba(2,6,23,0.92)),radial-gradient(circle_at_85%_20%,rgba(194,65,12,0.45),transparent_45%),radial-gradient(circle_at_5%_85%,rgba(37,99,235,0.25),transparent_50%)]" />
      <div className="absolute inset-0 opacity-[0.06] [background-image:linear-gradient(transparent_94%,rgba(255,255,255,0.2)_94%),linear-gradient(90deg,transparent_94%,rgba(255,255,255,0.2)_94%)] [background-size:42px_42px]" />

      <div className="relative z-10 flex h-full flex-col">
        <p className="text-4xl font-semibold tracking-tight sm:text-5xl">
          Brick<span className="text-[#C2410C]">Ops</span>
          <span className="align-top text-sm sm:text-base">TM</span>
        </p>

        {badge ? <p className="mt-6 inline-flex w-fit rounded-xl border border-[#C2410C]/50 bg-[#C2410C]/15 px-4 py-2 text-base text-orange-200">{badge}</p> : null}

        <h2 className="mt-6 max-w-[12ch] text-[42px] font-semibold leading-[1.06] sm:text-[54px]">
          {title} {highlight ? <span className="text-[#C2410C]">{highlight}</span> : null}
        </h2>

        <p className="mt-5 max-w-[34ch] text-xl leading-8 text-slate-200">{subtitle}</p>

        <ul className="mt-8 grid gap-4 sm:grid-cols-2">
          {features.map((feature) => (
            <li className="flex items-start gap-3" key={feature.title}>
              <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#C2410C] shadow-[0_8px_18px_rgba(194,65,12,0.35)]">{feature.icon}</span>
              <span>
                <span className="block text-xl font-semibold">{feature.title}</span>
                <span className="mt-1 block text-base text-slate-300">{feature.description}</span>
              </span>
            </li>
          ))}
        </ul>

        {stats?.length ? (
          <div className="mt-8 grid grid-cols-3 gap-3 rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur">
            {stats.map((stat) => (
              <div key={stat.label}>
                <div className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-[#C2410C]">{stat.icon}</div>
                <p className="mt-2 text-2xl font-semibold">{stat.value}</p>
                <p className="text-sm text-slate-300">{stat.label}</p>
              </div>
            ))}
          </div>
        ) : null}

        <div className="mt-auto rounded-2xl border border-white/20 bg-white/10 p-4 backdrop-blur">
          <p className="text-lg text-slate-100">{footer}</p>
        </div>
      </div>
    </aside>
  );
}
