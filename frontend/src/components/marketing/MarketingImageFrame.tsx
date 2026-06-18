import Image from "next/image";
import { AlertCircle } from "lucide-react";
import type { MarketingScreenshot } from "@/modules/marketing/types";

export function MarketingImageFrame({
  screenshot,
  priority = false,
  mobile = false
}: {
  screenshot: MarketingScreenshot;
  priority?: boolean;
  mobile?: boolean;
}) {
  return (
    <figure
      className={`overflow-hidden rounded-[28px] border border-slate-200 bg-white shadow-[0_30px_80px_rgba(15,23,42,0.08)] ${
        mobile ? "max-w-[280px]" : ""
      }`}
    >
      <div className="relative bg-[linear-gradient(180deg,#F8FAFC,#EEF2FF)]">
        <Image
          alt={screenshot.alt}
          className="h-auto w-full object-cover"
          height={screenshot.height}
          loading={priority ? "eager" : "lazy"}
          priority={priority}
          sizes={mobile ? "(max-width: 768px) 220px, 280px" : "(max-width: 768px) 100vw, 720px"}
          src={screenshot.src}
          width={screenshot.width}
        />
      </div>
      <figcaption className="flex items-start gap-2 border-t border-slate-200 bg-slate-50 px-4 py-3 text-sm leading-6 text-slate-600">
        <AlertCircle className="mt-0.5 h-4 w-4 flex-shrink-0 text-[#C2410C]" />
        <span>{screenshot.placeholderLabel}</span>
      </figcaption>
    </figure>
  );
}
