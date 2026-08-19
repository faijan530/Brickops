"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { ReactNode, useEffect } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { AuthGuard } from "@/components/auth/auth-guard";
import { OnboardingShell } from "@/components/onboarding/onboarding-shell";
import { OnboardingStepper } from "@/components/onboarding/onboarding-stepper";
import { ButtonLoader, LoadingOverlay } from "@/components/ui/loading";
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
        subtitle="From production to sales, manage everything in one place."
        trustPoints={["Production Tracking", "Stock Management", "Sales & Billing", "Multi-Plant Ready", "Offline Support"]}
        footerNote="Your plant data remains private and securely isolated."
      >
        <div className="relative">
          <LoadingOverlay show={createFirstPlant.isPending} message="Creating your first plant..." />
        <OnboardingStepper current="plant" />

        <div className="mb-6">
          <h2 className="text-4xl font-semibold tracking-tight text-[#1E293B]">Setup your first plant</h2>
          <p className="mt-2 text-lg text-slate-600">This will be your main operational unit. You can add more plants later.</p>
        </div>

        <div className="mb-5 flex items-center gap-3 rounded-2xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-900">
          <SparkIcon />
          <span>We&apos;ve auto-suggested a plant name for you. You can edit it if needed.</span>
        </div>

        <form className="space-y-5" onSubmit={handleSubmit(onSubmit)}>
          <label className="block">
            <span className="mb-2 block text-sm font-semibold text-[#1E293B]">Plant Name <span className="text-red-500">*</span></span>
            <InputWithIcon
              actionIcon={<EditIcon />}
              ariaInvalid={!!errors.plantName}
              icon={<BusinessIcon />}
              placeholder="Enter plant name"
              {...register("plantName")}
            />
            {errors.plantName ? <p className="mt-1 text-xs text-red-600">{errors.plantName.message}</p> : null}
          </label>

          <label className="block">
            <span className="mb-2 block text-sm font-semibold text-[#1E293B]">Plant Address <span className="text-red-500">*</span></span>
            <div className={`flex rounded-2xl border ${errors.address ? "border-red-500" : "border-slate-300"} px-3 focus-within:border-[#C2410C] focus-within:ring-4 focus-within:ring-orange-100`}>
              <div className="pt-4 text-slate-500"><LocationIcon /></div>
              <textarea
                aria-invalid={!!errors.address}
                className="w-full border-0 bg-transparent px-3 py-3 text-slate-900 outline-none"
                maxLength={200}
                placeholder="Enter full address of the plant"
                {...register("address")}
              />
              <div className="flex items-end pb-3 text-xs text-slate-400">0/200</div>
            </div>
            <div className="mt-1 flex items-center justify-between">
              {errors.address ? <p className="text-xs text-red-600">{errors.address.message}</p> : <span />}
            </div>
          </label>

          <div className="grid gap-4 md:grid-cols-2">
            <label className="block">
              <span className="mb-2 block text-sm font-semibold text-[#1E293B]">State <span className="text-red-500">*</span></span>
              <InputWithIcon ariaInvalid={!!errors.state} icon={<MapIcon />} placeholder="Select state" {...register("state")} />
              {errors.state ? <p className="mt-1 text-xs text-red-600">{errors.state.message}</p> : null}
            </label>
            <label className="block">
              <span className="mb-2 block text-sm font-semibold text-[#1E293B]">District <span className="text-red-500">*</span></span>
              <InputWithIcon ariaInvalid={!!errors.district} icon={<DistrictIcon />} placeholder="Select district" {...register("district")} />
              {errors.district ? <p className="mt-1 text-xs text-red-600">{errors.district.message}</p> : null}
            </label>
          </div>

          <label className="block">
            <span className="mb-2 block text-sm font-semibold text-[#1E293B]">Plant Mobile (Optional)</span>
            <div className={`flex overflow-hidden rounded-2xl border ${errors.mobile ? "border-red-500" : "border-slate-300"} focus-within:border-[#C2410C] focus-within:ring-4 focus-within:ring-orange-100`}>
              <div className="flex min-h-[52px] items-center gap-2 border-r border-slate-200 bg-slate-50 px-3 text-slate-600">
                <MobileIcon />
                <span className="text-sm font-semibold">+91</span>
              </div>
              <input
                aria-invalid={!!errors.mobile}
                className="w-full border-0 !ring-0 focus:!ring-0"
                inputMode="numeric"
                placeholder="Enter plant mobile number"
                {...register("mobile")}
              />
            </div>
            {errors.mobile ? <p className="mt-1 text-xs text-red-600">{errors.mobile.message}</p> : null}
          </label>

          <div className="flex items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
            <ShieldCheckIcon />
            <span>This plant will be set as your default active plant.</span>
          </div>

          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
            <button className="onboard-btn-secondary" onClick={() => router.push("/onboarding/account")} type="button">Back</button>
            <ButtonLoader className="onboard-btn-primary w-full sm:w-auto sm:min-w-[220px]" isLoading={createFirstPlant.isPending} loadingText="Creating plant..." tone="light" type="submit">
              Continue
            </ButtonLoader>
          </div>
        </form>
        </div>
      </OnboardingShell>
    </AuthGuard>
  );
}

function InputWithIcon({
  icon,
  actionIcon,
  ariaInvalid,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & { icon: ReactNode; actionIcon?: ReactNode; ariaInvalid?: boolean }) {
  return (
    <div className={`flex items-center gap-3 rounded-2xl border px-3 ${ariaInvalid ? "border-red-500" : "border-slate-300"} focus-within:border-[#C2410C] focus-within:ring-4 focus-within:ring-orange-100`}>
      <span className="text-slate-500">{icon}</span>
      <input className="w-full border-0 !ring-0 focus:!ring-0" {...props} />
      {actionIcon ? <span className="text-slate-400">{actionIcon}</span> : null}
    </div>
  );
}

function SparkIcon() { return <span aria-hidden className="text-blue-500">✦</span>; }
function BusinessIcon() { return <span aria-hidden>🏢</span>; }
function EditIcon() { return <span aria-hidden>✎</span>; }
function LocationIcon() { return <span aria-hidden>📍</span>; }
function MapIcon() { return <span aria-hidden>🗺️</span>; }
function DistrictIcon() { return <span aria-hidden>🏬</span>; }
function MobileIcon() { return <span aria-hidden>📱</span>; }
function ShieldCheckIcon() { return <span aria-hidden>🛡️</span>; }

