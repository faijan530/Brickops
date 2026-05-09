import Link from "next/link";
import { ReactNode } from "react";

type ActionCardProps = {
  title: string;
  description: string;
  icon: ReactNode;
  href?: string;
  disabled?: boolean;
  accent?: "orange" | "blue" | "green" | "purple" | "amber" | "teal";
};

const accentMap = {
  orange: "text-orange-600 bg-orange-50",
  blue: "text-blue-600 bg-blue-50",
  green: "text-emerald-600 bg-emerald-50",
  purple: "text-purple-600 bg-purple-50",
  amber: "text-amber-600 bg-amber-50",
  teal: "text-teal-600 bg-teal-50"
};

export function ActionCard({ title, description, icon, href, disabled, accent = "orange" }: ActionCardProps) {
  const inner = (
    <div className={`rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition ${disabled ? "opacity-70" : "hover:-translate-y-0.5 hover:shadow-md"}`}>
      <div className="flex items-start gap-3">
        <span className={`inline-flex h-11 w-11 items-center justify-center rounded-xl ${accentMap[accent]}`}>{icon}</span>
        <div>
          <p className="text-base font-semibold text-[#0F172A]">{title}</p>
          <p className="mt-1 text-sm text-slate-600">{description}</p>
        </div>
      </div>
    </div>
  );

  if (disabled || !href) return inner;
  return <Link href={href}>{inner}</Link>;
}
