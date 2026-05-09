import { AppLoader } from "./AppLoader";

type InlineLoaderProps = {
  label?: string;
  className?: string;
};

export function InlineLoader({ label = "Loading", className }: InlineLoaderProps) {
  return <AppLoader className={className} label={label} size="sm" tone="neutral" />;
}
