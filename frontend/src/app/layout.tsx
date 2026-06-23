import type { Metadata } from "next";
import "./globals.css";
import { Providers } from "./providers";
import { OfflineBanner } from "@/components/feedback";
import { ErrorBoundary } from "@/components/system/ErrorBoundary";

export const metadata: Metadata = {
  icons: {
    icon: "/favicon.ico",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <Providers>
          <ErrorBoundary>
            <OfflineBanner />
            {children}
          </ErrorBoundary>
        </Providers>
      </body>
    </html>
  );
}
