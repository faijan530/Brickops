import { ReactNode } from "react";

type AppLoaderProps = {
  className?: string;
  label?: string;
  size?: "sm" | "md" | "lg";
  tone?: "brand" | "neutral" | "light";
  trailing?: ReactNode;
};

const sizeMap = {
  sm: "h-4 w-4 border-2",
  md: "h-5 w-5 border-2",
  lg: "h-7 w-7 border-[2.5px]"
};

const toneMap = {
  brand: "border-[#C2410C]/25 border-t-[#C2410C]",
  neutral: "border-slate-300 border-t-slate-600",
  light: "border-white/35 border-t-white"
};

export function AppLoader({ className = "", label = "Loading", size = "md", tone = "brand", trailing }: AppLoaderProps) {
  return (
    <span className={`inline-flex items-center gap-2 text-sm font-medium text-current ${className}`} role="status" aria-live="polite">
      <span
        aria-hidden
        className={`inline-block rounded-full ${sizeMap[size]} ${toneMap[tone]} motion-safe:animate-spin motion-reduce:animate-none`}
      />
      <span>{label}</span>
      {trailing}
    </span>
  );
}
