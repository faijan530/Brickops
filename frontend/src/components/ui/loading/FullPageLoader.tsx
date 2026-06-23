import { AppLoader } from "./AppLoader";

type FullPageLoaderProps = {
  message?: string;
};

export function FullPageLoader({ message = "Preparing your workspace..." }: FullPageLoaderProps) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] p-6">
      <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white px-8 py-10 text-center shadow-[0_10px_40px_rgba(0,0,0,0.08)]">
        <div className="flex justify-center mb-2 px-[18px]">
          <img src="/logo_light_bg.png" alt="BrickOps Logo" className="w-[140px] h-auto object-contain" />
        </div>
        <p className="mt-2 text-sm text-slate-500">Operational ERP Platform</p>
        <div className="mt-6 flex justify-center">
          <AppLoader label={message} size="md" tone="brand" />
        </div>
      </div>
    </div>
  );
}
