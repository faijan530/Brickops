import { ReactNode } from "react";
import { AuthBackground } from "./AuthBackground";

export function AuthLayout({ left, right }: { left: ReactNode; right: ReactNode }) {
  return (
    <AuthBackground>
      <div className="w-full overflow-hidden rounded-[24px] sm:rounded-[28px] lg:rounded-[32px] bg-white shadow-[0_20px_50px_-12px_rgba(0,0,0,0.08),0_1px_3px_rgba(0,0,0,0.04)] border border-slate-100">
        <div className="grid lg:grid-cols-[41%_59%] items-stretch min-h-[640px]">
          <div className="hidden lg:block bg-[#0A1124] p-3 sm:p-4">
            {left}
          </div>
          <div className="flex flex-col justify-center px-5 py-8 sm:px-10 sm:py-10 lg:px-12 lg:py-10 xl:px-16">
            {right}
          </div>
        </div>
      </div>
    </AuthBackground>
  );
}
