"use client";

import { useRouter } from "next/navigation";
import { AuthGuard } from "@/components/auth/auth-guard";
import { OnboardingShell } from "@/components/onboarding/onboarding-shell";
import { OnboardingStepper } from "@/components/onboarding/onboarding-stepper";
import { useCompleteDefaults } from "@/modules/auth/hooks";
import { useAuthStore } from "@/store/auth.store";

export default function OnboardingSetupPage() {
  const router = useRouter();
  const completeDefaults = useCompleteDefaults();
  const setOnboarding = useAuthStore((s) => s.setOnboarding);

  const onComplete = async () => {
    const onboarding = await completeDefaults.mutateAsync({
      useDefaultBrickSizes: true,
      useDefaultUnits: true,
      useDefaultMaterialTypes: true,
      useDefaultExpenseCategories: true
    });

    setOnboarding(onboarding);
    router.push("/dashboard");
  };

  return (
    <AuthGuard>
      <OnboardingShell
        title="You're almost ready!"
        subtitle="Let's finish a few quick defaults to get your factory ready."
        trustPoints={["Secure & Isolated", "Offline Ready", "Multi-Plant Support", "Real-time Insights"]}
        footerNote="Setup takes less than 2 minutes and can be changed later."
      >
        <OnboardingStepper current="setup" />

        <div className="mb-6">
          <h2 className="text-4xl font-semibold tracking-tight text-[#1E293B]">Complete basic setup</h2>
          <p className="mt-2 text-lg text-slate-600">We'll create default data for you. You can customize it later anytime.</p>
        </div>

        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          <SetupCard
            description="Add commonly used brick sizes to get started."
            items={["9 Inch Brick", "8 Inch Brick"]}
            title="Default Brick Sizes"
          />
          <SetupCard description="Set standard units for materials and inventory." items={["Piece", "KG", "Ton", "Bag"]} title="Default Units" />
          <SetupCard description="Add common materials used in production." items={["Cement", "Fly Ash", "Sand", "Bheksi"]} title="Default Materials" />
          <SetupCard description="Add categories to manage your expenses." items={["Diesel", "Labour", "Maintenance", "Miscellaneous"]} title="Default Expense Categories" />

          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 md:col-span-2 xl:col-span-2">
            <h3 className="text-xl font-semibold text-[#1E293B]">Setup Summary</h3>
            <ul className="mt-4 space-y-2 text-slate-700">
              <li className="flex items-center gap-2"><span className="text-emerald-600">✓</span> All default data will be added safely</li>
              <li className="flex items-center gap-2"><span className="text-emerald-600">✓</span> You can modify or add more later</li>
              <li className="flex items-center gap-2"><span className="text-emerald-600">✓</span> Your factory will be ready to go</li>
            </ul>
          </div>
        </div>

        <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
          <button className="onboard-btn-secondary" onClick={() => router.push("/onboarding/plant")} type="button">Back</button>
          <button className="onboard-btn-primary w-full sm:w-auto sm:min-w-[240px]" onClick={onComplete} disabled={completeDefaults.isPending}>
            {completeDefaults.isPending ? "Applying defaults..." : "Launch Dashboard"}
          </button>
        </div>
      </OnboardingShell>
    </AuthGuard>
  );
}

function SetupCard({ title, description, items }: { title: string; description: string; items: string[] }) {
  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-5 transition hover:-translate-y-0.5 hover:shadow-md">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-lg font-semibold text-[#1E293B]">{title}</h3>
        <span className="rounded-full bg-emerald-100 px-2 py-1 text-xs font-semibold text-emerald-700">Ready</span>
      </div>
      <p className="text-sm text-slate-600">{description}</p>
      <ul className="mt-4 space-y-2 text-sm text-slate-700">
        {items.map((item) => (
          <li className="flex items-center gap-2" key={item}>
            <span className="text-[#2563EB]">•</span>
            {item}
          </li>
        ))}
      </ul>
    </article>
  );
}
