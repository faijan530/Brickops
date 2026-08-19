"use client";

import { useRouter } from "next/navigation";
import { AuthGuard } from "@/components/auth/auth-guard";
import { OnboardingShell } from "@/components/onboarding/onboarding-shell";
import { OnboardingStepper } from "@/components/onboarding/onboarding-stepper";
import { usePlants } from "@/modules/auth/hooks";

export default function OnboardingPlantReviewPage() {
  const router = useRouter();
  const plantsQuery = usePlants();
  const plants = plantsQuery.data ?? [];
  const plant = plants.find((row) => row.isDefault) ?? plants[0];

  return (
    <AuthGuard>
      <OnboardingShell
        title="Powering brick factories digitally"
        subtitle="Review the plant created in Step 2 before continuing."
        trustPoints={["Production Tracking", "Stock Management", "Sales & Billing", "Multi-Plant Ready", "Offline Support"]}
        footerNote="Your plant is already created. Going back here will not create a duplicate plant."
      >
        <OnboardingStepper current="plant" />

        <div className="mb-6">
          <h2 className="text-3xl font-semibold tracking-tight text-[#1E293B] sm:text-4xl">Plant details</h2>
          <p className="mt-2 text-base text-slate-600 sm:text-lg">This step is complete. Review the saved plant and continue to the final setup.</p>
        </div>

        {plantsQuery.isLoading ? (
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 text-slate-600">Loading plant details...</div>
        ) : plant ? (
          <div className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-5 sm:grid-cols-2">
            <ReviewField label="Plant Name" value={plant.name} />
            <ReviewField label="Plant Mobile" value={plant.mobile ? `+91 ${plant.mobile}` : null} />
            <ReviewField label="Address" value={plant.address} />
            <ReviewField label="District" value={plant.district} />
            <ReviewField label="State" value={plant.state} />
            <ReviewField label="Default Plant" value={plant.isDefault ? "Yes" : "No"} />
          </div>
        ) : (
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-amber-900">
            No saved plant was found. Return to plant setup to create your first plant.
          </div>
        )}

        <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
          <button className="onboard-btn-secondary" onClick={() => router.push("/onboarding/account")} type="button">Back</button>
          <button
            className="onboard-btn-primary w-full sm:w-auto sm:min-w-[220px] disabled:cursor-not-allowed disabled:opacity-60"
            disabled={!plant}
            onClick={() => router.push("/onboarding/setup")}
            type="button"
          >
            Continue
          </button>
        </div>
      </OnboardingShell>
    </AuthGuard>
  );
}

function ReviewField({ label, value }: { label: string; value?: string | null }) {
  return (
    <div className="rounded-xl bg-slate-50 px-4 py-3">
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p>
      <p className="mt-1 text-base font-semibold text-[#1E293B]">{value || "Not provided"}</p>
    </div>
  );
}
