import type { Metadata } from "next";
import type { ReactNode } from "react";
import { PlatformAdminShell } from "@/components/platform-admin/PlatformAdminShell";

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function PlatformAdminLayout({ children }: { children: ReactNode }) {
  return <PlatformAdminShell>{children}</PlatformAdminShell>;
}
