"use client";

import { useRouter } from "next/navigation";
import { AuthGuard } from "@/components/auth/auth-guard";
import { OnboardingShell } from "@/components/onboarding/onboarding-shell";
import { OnboardingStepper } from "@/components/onboarding/onboarding-stepper";
import { useTenantMe } from "@/modules/auth/hooks";
import { useAuthStore } from "@/store/auth.store";

type TenantReview = {
  businessName?: string;
  gstin?: string | null;
  businessType?: string | null;
  owner?: {
    fullName?: string | null;
    mobile?: string | null;
    email?: string | null;
  } | null;
};

export default function OnboardingAccountReviewPage() {
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const onboarding = useAuthStore((s) => s.onboarding);
  const tenantQuery = useTenantMe();
  const tenant = tenantQuery.data as TenantReview | undefined;
  const owner = tenant?.owner;
  const ownerName = owner ? owner.fullName : user?.fullName;
  const ownerMobile = owner ? owner.mobile : user?.mobile;
  const ownerEmail = owner ? owner.email : user?.email;

  const continueFlow = () => {
    if (onboarding?.completed) {
      router.push("/dashboard");
      return;
    }
    if (onboarding?.plantSetupCompleted) {
      router.push("/onboarding/plant/review");
      return;
    }
    router.push("/onboarding/plant");
  };

  return (
    <AuthGuard>
      <OnboardingShell
        title="Manage your brick factory digitally"
        subtitle="Review the account created in Step 1 before continuing."
        trustPoints={["Production Tracking", "Stock Management", "Sales & Billing", "Role-based Access", "Plant-level Records"]}
        footerNote="Your account is already created. Going back here will not create another account."
      >
        <OnboardingStepper current="account" />

        <div className="mb-6">
          <h2 className="text-3xl font-semibold tracking-tight text-[#1E293B] sm:text-4xl">Account details</h2>
          <p className="mt-2 text-base text-slate-600 sm:text-lg">This step is complete. Review the saved details and continue to plant setup.</p>
        </div>

        {tenantQuery.isLoading ? (
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 text-slate-600">Loading account details...</div>
        ) : (
          <div className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-5 sm:grid-cols-2">
            <ReviewField label="Business Name" value={tenant?.businessName} />
            <ReviewField label="Owner Full Name" value={ownerName} />
            <ReviewField label="Mobile Number" value={ownerMobile ? `+91 ${ownerMobile}` : null} />
            <ReviewField label="Email Address" value={ownerEmail} />
            <ReviewField label="GSTIN" value={tenant?.gstin} />
            <ReviewField label="Business Type" value={tenant?.businessType} />
          </div>
        )}

        <div className="mt-6 flex justify-end">
          <button className="onboard-btn-primary w-full sm:w-auto sm:min-w-[220px]" onClick={continueFlow} type="button">Continue</button>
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
