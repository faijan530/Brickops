import { ReactNode } from "react";

type AuthCardProps = {
  children: ReactNode;
  fullHeight?: boolean;
};

export function AuthCard({ children, fullHeight = false }: AuthCardProps) {
  return (
    <section className={`rounded-[28px] border border-slate-200 bg-white p-5 shadow-[0_10px_40px_rgba(0,0,0,0.08)] sm:p-8 lg:p-10 ${fullHeight ? "h-full" : ""}`}>
      {children}
    </section>
  );
}
