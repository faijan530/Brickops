import { ReactNode } from "react";

export function DashboardContent({ children }: { children: ReactNode }) {
  return (
    <div className="flex-1 overflow-y-auto bg-[#F8FAFC]">
      <div className="mx-auto w-full max-w-[1400px] p-4 sm:p-6">{children}</div>
    </div>
  );
}
