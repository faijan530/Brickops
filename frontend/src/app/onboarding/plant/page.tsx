"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { AuthGuard } from "@/components/auth/auth-guard";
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
      <main className="min-h-screen p-6">
        <div className="mx-auto max-w-md rounded-lg bg-white p-6 shadow">
          <h1 className="text-xl font-semibold">Setup your first plant</h1>
          <p className="mt-2 text-sm text-slate-600">This is where production, stock and dispatch will be managed.</p>

          <form className="mt-4 space-y-3" onSubmit={handleSubmit(onSubmit)}>
            <input placeholder="Plant Name" {...register("plantName")} />
            {errors.plantName && <p className="text-xs text-red-600">{errors.plantName.message}</p>}
            <input placeholder="Plant Address" {...register("address")} />
            {errors.address && <p className="text-xs text-red-600">{errors.address.message}</p>}
            <input placeholder="State" {...register("state")} />
            <input placeholder="District" {...register("district")} />
            <input placeholder="Plant Mobile (optional)" {...register("mobile")} />
            <button className="w-full bg-brand-500 text-white" disabled={createFirstPlant.isPending} type="submit">
              {createFirstPlant.isPending ? "Creating plant..." : "Create plant"}
            </button>
          </form>
        </div>
      </main>
    </AuthGuard>
  );
}