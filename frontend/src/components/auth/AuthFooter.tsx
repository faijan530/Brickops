import { ReactNode } from "react";

export function AuthFooter({ children }: { children: ReactNode }) {
  return <footer className="mt-8 border-t border-slate-200 pt-5 text-sm text-slate-500">{children}</footer>;
}
