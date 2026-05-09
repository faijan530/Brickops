import { ReactNode } from "react";

export function AuthBackground({ children }: { children: ReactNode }) {
  return (
    <main className="min-h-screen bg-gradient-to-b from-slate-50 to-slate-100 p-3 sm:p-6">
      <div className="mx-auto max-w-[1500px]">{children}</div>
    </main>
  );
}
