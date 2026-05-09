import { AppLoader } from "./AppLoader";

type LoadingOverlayProps = {
  show: boolean;
  message?: string;
};

export function LoadingOverlay({ show, message = "Processing..." }: LoadingOverlayProps) {
  if (!show) return null;

  return (
    <div
      className="absolute inset-0 z-30 flex items-center justify-center rounded-[inherit] bg-white/65 backdrop-blur-[2px]"
      aria-live="polite"
      aria-busy
    >
      <div className="rounded-2xl border border-slate-200 bg-white/90 px-5 py-4 shadow-lg">
        <AppLoader label={message} size="md" tone="brand" />
      </div>
    </div>
  );
}
