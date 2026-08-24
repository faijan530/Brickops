import { ReactNode } from "react";

export function AuthFooter({ children }: { children: ReactNode }) {
  return <footer className="mt-6 text-center">{children}</footer>;
}
