import { ReactNode } from "react";

export function AuthCard({ children }: { children: ReactNode }) {
  return <div className="w-full max-w-[540px] mx-auto">{children}</div>;
}
