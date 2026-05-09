import Link from "next/link";

type ShortcutCardProps = {
  title: string;
  href?: string;
  disabled?: boolean;
};

export function ShortcutCard({ title, href, disabled }: ShortcutCardProps) {
  const className = `flex min-h-[96px] items-center justify-center rounded-xl border border-slate-200 bg-white px-3 py-3 text-center text-sm font-medium leading-snug transition ${
    disabled ? "cursor-not-allowed text-slate-400" : "text-slate-700 hover:border-slate-300 hover:shadow-sm"
  }`;

  if (disabled || !href) {
    return <div className={className}>{title}</div>;
  }
  return <Link href={href} className={className}>{title}</Link>;
}
