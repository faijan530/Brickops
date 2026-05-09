import { ReactNode } from "react";
import { AuthBackground } from "./AuthBackground";

export function AuthLayout({ left, right }: { left: ReactNode; right: ReactNode }) {
  return (
    <AuthBackground>
      <div className="grid min-h-[calc(100vh-1.5rem)] gap-4 rounded-[30px] bg-white p-3 shadow-[0_12px_48px_rgba(0,0,0,0.08)] lg:grid-cols-[56%_44%] lg:p-4">
        <div className="rounded-[26px]">{left}</div>
        <div className="flex items-stretch rounded-[26px] p-1 sm:p-2">{right}</div>
      </div>
    </AuthBackground>
  );
}
