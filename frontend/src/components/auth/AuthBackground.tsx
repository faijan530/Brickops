import { ReactNode } from "react";

export function AuthBackground({ children }: { children: ReactNode }) {
  return (
    <main className="min-h-screen bg-[#F8FAFC] flex flex-col justify-center items-center p-3 sm:p-6 lg:p-8">
      <div className="w-full max-w-[1200px] my-auto">{children}</div>
    </main>
  );
}
