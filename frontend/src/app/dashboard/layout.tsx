import { ReactNode } from "react";
import { DashboardAppLayout } from "@/components/dashboard/layout";

export default function Layout({ children }: { children: ReactNode }) {
  return <DashboardAppLayout>{children}</DashboardAppLayout>;
}
