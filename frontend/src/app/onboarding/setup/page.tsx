"use client";

import { useRouter } from "next/navigation";
import { AuthGuard } from "@/components/auth/auth-guard";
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
      <main className="min-h-screen p-6">
        <div className="mx-auto max-w-md rounded-lg bg-white p-6 shadow">
          <h1 className="text-xl font-semibold">Complete basic setup</h1>
          <p className="mt-2 text-sm text-slate-600">We can automatically create default settings for your factory.</p>
          <ul className="mt-4 space-y-1 text-sm text-slate-700">
            <li>9 Inch Brick</li>
            <li>8 Inch Brick</li>
            <li>Default Units</li>
            <li>Default Materials</li>
            <li>Default Expenses</li>
          </ul>
          <button className="mt-5 w-full bg-brand-500 text-white" onClick={onComplete} disabled={completeDefaults.isPending}>
            {completeDefaults.isPending ? "Applying defaults..." : "Complete setup"}
          </button>
        </div>
      </main>
    </AuthGuard>
  );
}