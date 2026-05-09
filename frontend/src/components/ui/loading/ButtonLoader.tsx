import { ReactNode } from "react";
import { AppLoader } from "./AppLoader";

type ButtonLoaderProps = {
  isLoading: boolean;
  children: ReactNode;
  loadingText: string;
  className?: string;
  disabled?: boolean;
  tone?: "brand" | "neutral" | "light";
  type?: "button" | "submit" | "reset";
  onClick?: () => void;
};

export function ButtonLoader({
  isLoading,
  children,
  loadingText,
  className = "",
  disabled,
  tone = "brand",
  type = "button",
  onClick
}: ButtonLoaderProps) {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={isLoading || disabled}
      aria-busy={isLoading}
      className={className}
    >
      <span className="relative inline-flex items-center justify-center">
        <span className={isLoading ? "invisible" : ""}>{children}</span>
        {isLoading ? (
          <span className="absolute inset-0 inline-flex items-center justify-center">
            <AppLoader label={loadingText} size="sm" tone={tone} className="text-inherit" />
          </span>
        ) : null}
      </span>
    </button>
  );
}
