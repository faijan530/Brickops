"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { AuthGuard } from "@/components/auth/auth-guard";
import { OnboardingShell } from "@/components/onboarding/onboarding-shell";
import { OnboardingStepper } from "@/components/onboarding/onboarding-stepper";
import { useCreateFirstPlant } from "@/modules/auth/hooks";
import { useAuthStore } from "@/store/auth.store";

const schema = z.object({
  plantName: z.string().min(2),
  address: z.string().min(5),
  state: z.string().min(2),
  district: z.string().min(2),
  mobile: z.string().regex(/^[6-9]\d{9}$/).optional().or(z.literal(""))
});

type FormData = z.infer<typeof schema>;

export default function OnboardingPlantPage() {
  const router = useRouter();
  const createFirstPlant = useCreateFirstPlant();
  const setOnboarding = useAuthStore((s) => s.setOnboarding);
  const onboarding = useAuthStore((s) => s.onboarding);
  const user = useAuthStore((s) => s.user);

  const { register, handleSubmit, setValue, formState: { errors } } = useForm<FormData>({ resolver: zodResolver(schema) });

  useEffect(() => {
    if (onboarding?.plantSetupCompleted) {
      router.replace("/onboarding/setup");
    }
  }, [onboarding, router]);

  useEffect(() => {
    if (user?.fullName) {
      setValue("plantName", `${user.fullName.toUpperCase()} - Main Plant`);
    }
  }, [user, setValue]);

  const onSubmit = async (data: FormData) => {
    const result = await createFirstPlant.mutateAsync({
      plantName: data.plantName,
      address: data.address,
      state: data.state,
      district: data.district,
      mobile: data.mobile || undefined
    });
    setOnboarding(result.onboarding);
    router.push("/onboarding/setup");
  };

  return (
    <AuthGuard>
      <OnboardingShell
        title="Powering brick factories digitally"
        subtitle="From production to dispatch, manage everything in one place."
        trustPoints={["Production Tracking", "Stock Management", "Dispatch & Billing", "Multi-Plant Ready", "Offline Support"]}
        footerNote="Your plant data remains private and securely isolated."
      >
        <OnboardingStepper current="plant" />

        <div className="mb-6">
          <h2 className="text-4xl font-semibold tracking-tight text-[#1E293B]">Setup your first plant</h2>
          <p className="mt-2 text-lg text-slate-600">This will be your main operational unit. You can add more plants later.</p>
        </div>

        <div className="mb-5 rounded-2xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-900">
          We have auto-suggested a plant name for you. You can edit it if needed.
        </div>

        <form className="space-y-5" onSubmit={handleSubmit(onSubmit)}>
          <label className="block">
            <span className="mb-2 block text-sm font-semibold text-[#1E293B]">Plant Name <span className="text-red-500">*</span></span>
            <input aria-invalid={!!errors.plantName} placeholder="Enter plant name" {...register("plantName")} />
            {errors.plantName ? <p className="mt-1 text-xs text-red-600">{errors.plantName.message}</p> : null}
          </label>

          <label className="block">
            <span className="mb-2 block text-sm font-semibold text-[#1E293B]">Plant Address <span className="text-red-500">*</span></span>
            <textarea
              aria-invalid={!!errors.address}
              className="onboard-input min-h-[120px] resize-none"
              maxLength={200}
              placeholder="Enter full address of the plant"
              {...register("address")}
            />
            <div className="mt-1 flex items-center justify-between">
              {errors.address ? <p className="text-xs text-red-600">{errors.address.message}</p> : <span />}
            </div>
          </label>

          <div className="grid gap-4 md:grid-cols-2">
            <label className="block">
              <span className="mb-2 block text-sm font-semibold text-[#1E293B]">State <span className="text-red-500">*</span></span>
              <input aria-invalid={!!errors.state} placeholder="Enter state" {...register("state")} />
              {errors.state ? <p className="mt-1 text-xs text-red-600">{errors.state.message}</p> : null}
            </label>
            <label className="block">
              <span className="mb-2 block text-sm font-semibold text-[#1E293B]">District <span className="text-red-500">*</span></span>
              <input aria-invalid={!!errors.district} placeholder="Enter district" {...register("district")} />
              {errors.district ? <p className="mt-1 text-xs text-red-600">{errors.district.message}</p> : null}
            </label>
          </div>

          <label className="block">
            <span className="mb-2 block text-sm font-semibold text-[#1E293B]">Plant Mobile (Optional)</span>
            <input aria-invalid={!!errors.mobile} inputMode="numeric" placeholder="Enter plant mobile number" {...register("mobile")} />
            {errors.mobile ? <p className="mt-1 text-xs text-red-600">{errors.mobile.message}</p> : null}
          </label>

          <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
            This plant will be set as your default active plant.
          </div>

          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
            <button className="onboard-btn-secondary" onClick={() => router.push("/register")} type="button">Back</button>
            <button className="onboard-btn-primary w-full sm:w-auto sm:min-w-[220px]" disabled={createFirstPlant.isPending} type="submit">
              {createFirstPlant.isPending ? "Creating plant..." : "Continue"}
            </button>
          </div>
        </form>
      </OnboardingShell>
    </AuthGuard>
  );
}
