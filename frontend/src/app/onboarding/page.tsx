"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuthStore } from "@/store/auth.store";

export default function OnboardingIndexPage() {
  const router = useRouter();
  const onboarding = useAuthStore((s) => s.onboarding);

  useEffect(() => {
    if (!onboarding || !onboarding.plantSetupCompleted) {
      router.replace("/onboarding/plant");
      return;
    }

    if (!onboarding.masterSetupCompleted) {
      router.replace("/onboarding/setup");
      return;
    }

    router.replace("/dashboard");
  }, [onboarding, router]);

  return <div className="p-6">Redirecting...</div>;
}