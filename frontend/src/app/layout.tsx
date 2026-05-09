import "./globals.css";
import { Providers } from "./providers";
import { OfflineBanner } from "@/components/feedback";
import { ErrorBoundary } from "@/components/system/ErrorBoundary";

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
