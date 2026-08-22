export function AuthHeader({ eyebrow, title, subtitle }: { eyebrow?: string; title: string; subtitle: string }) {
  return (
    <header className="mb-7 sm:mb-8">
      {eyebrow ? <p className="text-xs font-semibold uppercase tracking-wider text-[#E9500E] mb-1.5">{eyebrow}</p> : null}
      <h1 className="text-[28px] font-bold tracking-tight text-[#0F172A] sm:text-[34px] lg:text-[38px] leading-tight">{title}</h1>
      <p className="mt-2 text-[15px] text-slate-500 sm:text-[17px] leading-normal">{subtitle}</p>
    </header>
  );
}
