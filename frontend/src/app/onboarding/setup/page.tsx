"use client";

import { useRouter } from "next/navigation";
import { ReactNode, useState } from "react";
import { AuthGuard } from "@/components/auth/auth-guard";
import { ErrorState } from "@/components/feedback";
import { OnboardingShell } from "@/components/onboarding/onboarding-shell";
import { OnboardingStepper } from "@/components/onboarding/onboarding-stepper";
import { ButtonLoader, LoadingOverlay } from "@/components/ui/loading";
import { useCompleteDefaults } from "@/modules/auth/hooks";
import { useAuthStore } from "@/store/auth.store";
import { getErrorMessage } from "@/utils/error";

export default function OnboardingSetupPage() {
  const router = useRouter();
  const completeDefaults = useCompleteDefaults();
  const setOnboarding = useAuthStore((s) => s.setOnboarding);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const onComplete = async () => {
    setSubmitError(null);
    try {
      const onboarding = await completeDefaults.mutateAsync({
        useDefaultBrickSizes: true,
        useDefaultUnits: true,
        useDefaultMaterialTypes: true,
        useDefaultExpenseCategories: true
      });

      setOnboarding(onboarding);
      router.push("/dashboard");
    } catch (error) {
      setSubmitError(getErrorMessage(error, "Unable to complete setup. Please try again."));
    }
  };

  return (
    <AuthGuard>
      <OnboardingShell
        title="You're almost ready!"
        subtitle="Let's complete a few basic setups to get your factory ready to run."
        trustPoints={["Secure & Isolated", "Offline Ready", "Multi-Plant Support", "Real-time Insights"]}
        footerNote="Setup takes less than 2 minutes and can be changed later from settings."
        fullHeight={false}
      >
        <div className="relative">
          <LoadingOverlay show={completeDefaults.isPending} message="Setting up your factory..." />
        <OnboardingStepper current="setup" />

        <div className="mb-6">
          <h2 className="text-3xl font-semibold tracking-tight text-[#1E293B] sm:text-4xl">Complete basic setup</h2>
          <p className="mt-2 text-base text-slate-600 sm:text-lg">We&apos;ll create default data for you. You can customize it later anytime.</p>
        </div>
        {submitError ? <div className="mb-4"><ErrorState message={submitError} onRetry={onComplete} /></div> : null}

        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          <SetupCard accent="green" description="Add commonly used brick sizes to get started." icon={<CubeIcon />} items={["9 Inch Brick", "8 Inch Brick"]} statusLabel="Added" title="Default Brick Sizes" />
          <SetupCard accent="blue" description="Set standard units for materials and inventory." icon={<ScaleIcon />} items={["Piece", "KG", "Ton", "Bag"]} statusLabel="Added" title="Default Units" />
          <SetupCard accent="purple" description="Add common materials used in production." icon={<CartIcon />} items={["Cement", "Fly Ash", "Sand", "Bheksi"]} statusLabel="Added" title="Default Materials" />
          <SetupCard accent="orange" description="Add categories to manage your expenses." icon={<FolderIcon />} items={["Diesel", "Labour", "Maintenance", "Miscellaneous"]} statusLabel="Added" title="Default Expense Categories" />

          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 md:col-span-2 xl:col-span-2">
            <h3 className="text-xl font-semibold text-[#1E293B]">Setup Summary</h3>
            <ul className="mt-4 space-y-2 border-t border-slate-200 pt-4 text-slate-700">
              <li className="flex items-center gap-2"><SuccessDot /> All default data has been added</li>
              <li className="flex items-center gap-2"><SuccessDot /> You can modify or add more later</li>
              <li className="flex items-center gap-2"><SuccessDot /> Your factory is ready to go!</li>
            </ul>
            <div className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50 p-4">
              <p className="text-xl font-semibold text-emerald-800">Great! You&apos;re all set.</p>
              <p className="mt-1 text-sm text-emerald-900">Let&apos;s launch your dashboard and start managing your operations.</p>
            </div>
          </div>
        </div>

        <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
          <button className="onboard-btn-secondary" onClick={() => router.push("/onboarding/plant/review")} type="button">Back</button>
          <ButtonLoader className="onboard-btn-primary w-full sm:w-auto sm:min-w-[240px]" isLoading={completeDefaults.isPending} loadingText="Launching dashboard..." tone="light" onClick={onComplete}>
            Launch Dashboard
          </ButtonLoader>
        </div>
        </div>
      </OnboardingShell>
    </AuthGuard>
  );
}

function SetupCard({
  title,
  description,
  items,
  icon,
  statusLabel,
  accent
}: {
  title: string;
  description: string;
  items: string[];
  icon: ReactNode;
  statusLabel: string;
  accent: "green" | "blue" | "purple" | "orange" | "amber" | "teal";
}) {
  const accentMap: Record<typeof accent, { border: string; chip: string; dot: string }> = {
    green: { border: "border-emerald-200", chip: "bg-emerald-100 text-emerald-700", dot: "text-emerald-600" },
    blue: { border: "border-blue-200", chip: "bg-blue-100 text-blue-700", dot: "text-blue-600" },
    purple: { border: "border-purple-200", chip: "bg-purple-100 text-purple-700", dot: "text-purple-600" },
    orange: { border: "border-orange-200", chip: "bg-orange-100 text-orange-700", dot: "text-orange-600" },
    amber: { border: "border-amber-200", chip: "bg-amber-100 text-amber-700", dot: "text-amber-600" },
    teal: { border: "border-teal-200", chip: "bg-teal-100 text-teal-700", dot: "text-teal-600" }
  };
  const current = accentMap[accent];

  return (
    <article className={`rounded-2xl border bg-white p-5 transition hover:-translate-y-0.5 hover:shadow-md ${current.border}`}>
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-white/70 text-slate-700">{icon}</span>
          <h3 className="text-lg font-semibold text-[#1E293B]">{title}</h3>
        </div>
        <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-emerald-500 text-white"><CheckIcon /></span>
      </div>
      <p className="text-sm text-slate-600">{description}</p>
      <ul className="mt-4 space-y-2 text-sm text-slate-700">
        {items.map((item) => (
          <li className="flex items-center gap-2" key={item}>
            <span className={current.dot}><DotIcon /></span>
            {item}
          </li>
        ))}
      </ul>
      <div className={`mt-4 flex items-center justify-center gap-2 rounded-xl px-3 py-2 text-center text-sm font-semibold ${current.chip}`}>
        <CheckIcon />
        <span>{statusLabel}</span>
      </div>
    </article>
  );
}

function SuccessDot() {
  return <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-emerald-100 text-emerald-700"><CheckIcon /></span>;
}

function IconBase({ children, className = "h-6 w-6" }: { children: ReactNode; className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24">
      {children}
    </svg>
  );
}

function CheckIcon() { return <IconBase className="h-4 w-4"><path d="m6 12 4 4 8-8" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" /></IconBase>; }
function DotIcon() { return <span className="inline-block h-2 w-2 rounded-full bg-current" />; }
function CubeIcon() { return <IconBase><path d="m3 8 9-5 9 5-9 5-9-5Zm0 0v8l9 5 9-5V8" stroke="currentColor" strokeLinejoin="round" strokeWidth="1.8" /></IconBase>; }
function ScaleIcon() { return <IconBase><path d="M12 5v14M7 7h10M6 10l-3 5h6l-3-5Zm12 0-3 5h6l-3-5Z" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" /></IconBase>; }
function CartIcon() { return <IconBase><path d="M3 5h2l2 10h10l2-7H7M10 19a1 1 0 1 0 0 2 1 1 0 0 0 0-2Zm7 0a1 1 0 1 0 0 2 1 1 0 0 0 0-2Z" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" /></IconBase>; }
function FolderIcon() { return <IconBase><path d="M3 7h6l2 2h10v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z" stroke="currentColor" strokeLinejoin="round" strokeWidth="1.8" /></IconBase>; }
