import type { Metadata } from "next";
import type { ReactNode } from "react";
import { DashboardAppLayout } from "@/components/dashboard/layout";

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function Layout({ children }: { children: ReactNode }) {
  return <DashboardAppLayout>{children}</DashboardAppLayout>;
}
