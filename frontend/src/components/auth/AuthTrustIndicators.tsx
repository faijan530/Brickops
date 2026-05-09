export function AuthTrustIndicators({ items }: { items: string[] }) {
  return (
    <ul className="space-y-2 rounded-2xl border border-orange-100 bg-orange-50 p-4 text-slate-700">
      {items.map((item) => (
        <li className="flex items-center gap-2 text-base" key={item}>
          <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#C2410C] text-xs font-semibold text-white">✓</span>
          {item}
        </li>
      ))}
    </ul>
  );
}
