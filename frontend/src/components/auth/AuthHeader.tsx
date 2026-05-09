export function AuthHeader({ eyebrow, title, subtitle }: { eyebrow?: string; title: string; subtitle: string }) {
  return (
    <header className="mb-8">
      {eyebrow ? <p className="text-lg font-medium text-[#C2410C]">{eyebrow}</p> : null}
      <h1 className="mt-2 text-4xl font-semibold tracking-tight text-[#0F172A] sm:text-5xl">{title}</h1>
      <p className="mt-4 max-w-xl text-xl text-slate-600">{subtitle}</p>
    </header>
  );
}
