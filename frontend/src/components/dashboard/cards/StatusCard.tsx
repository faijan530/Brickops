import { ReactNode } from "react";

type StatusCardProps = {
  title: string;
  value: string;
  note: string;
  icon: ReactNode;
  tone?: "green" | "blue" | "purple" | "orange";
};

const toneMap = {
  green: "border-emerald-200 bg-emerald-50/60 text-emerald-700",
  blue: "border-blue-200 bg-blue-50/60 text-blue-700",
  purple: "border-purple-200 bg-purple-50/60 text-purple-700",
  orange: "border-orange-200 bg-orange-50/60 text-orange-700"
};

export function StatusCard({ title, value, note, icon, tone = "green" }: StatusCardProps) {
  return (
    <article className={`min-w-0 rounded-2xl border p-4 ${toneMap[tone]}`}>
      <div className="mb-2 inline-flex h-9 w-9 items-center justify-center rounded-lg bg-white/70">{icon}</div>
      <p className="text-sm font-medium text-slate-700">{title}</p>
      <p className="mt-1 break-words text-[2rem] font-semibold leading-tight text-[#0F172A] sm:text-[2.25rem]">{value}</p>
      <p className="mt-1 break-words text-sm text-slate-600">{note}</p>
    </article>
  );
}
