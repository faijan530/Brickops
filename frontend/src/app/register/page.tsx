"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import axios from "axios";
import { useRouter } from "next/navigation";
import { ReactNode, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { OnboardingShell } from "@/components/onboarding/onboarding-shell";
import { OnboardingStepper } from "@/components/onboarding/onboarding-stepper";
import { useRegisterBusiness } from "@/modules/auth/hooks";

const schema = z.object({
  businessName: z.string().min(2),
  ownerName: z.string().min(2),
  mobile: z.string().regex(/^[6-9]\d{9}$/),
  password: z.string().min(8),
  email: z.string().email().optional().or(z.literal("")),
  gstin: z.string().regex(/^[0-9A-Z]{15}$/).optional().or(z.literal(""))
});

type FormData = z.infer<typeof schema>;

export default function RegisterPage() {
  const { register, handleSubmit, setError, watch, formState: { errors } } = useForm<FormData>({ resolver: zodResolver(schema) });
  const registerMutation = useRegisterBusiness();
  const router = useRouter();
  const [showPassword, setShowPassword] = useState(false);
  const password = watch("password") ?? "";

  const passwordStrength = useMemo(() => {
    let score = 0;
    if (password.length >= 8) score += 1;
    if (/[A-Z]/.test(password)) score += 1;
    if (/[0-9]/.test(password)) score += 1;
    if (/[^A-Za-z0-9]/.test(password)) score += 1;
    return score;
  }, [password]);

  const strengthLabel = ["Weak", "Weak", "Fair", "Good", "Strong"][passwordStrength];

  const onSubmit = async (data: FormData) => {
    try {
      const result = await registerMutation.mutateAsync({
        businessName: data.businessName,
        ownerName: data.ownerName,
        mobile: data.mobile,
        password: data.password,
        email: data.email || undefined,
        gstin: data.gstin || null
      });

      if (!result.onboarding.plantSetupCompleted) {
        router.push("/onboarding/plant");
        return;
      }

      if (!result.onboarding.masterSetupCompleted) {
        router.push("/onboarding/setup");
        return;
      }

      router.push("/dashboard");
    } catch (error) {
      if (axios.isAxiosError(error)) {
        const errorCode = error.response?.data?.errorCode as string | undefined;
        const message = (error.response?.data?.message as string | undefined) ?? "Registration failed";

        if (errorCode === "AUTH_DUPLICATE_ACCOUNT" || message.toLowerCase().includes("already exists")) {
          setError("mobile", { type: "server", message: "Mobile number already registered" });
          setError("email", { type: "server", message: "Email already registered" });
          return;
        }
      }

      setError("businessName", { type: "server", message: "Unable to create account. Please try again." });
    }
  };

  return (
    <OnboardingShell
      title="Manage your brick factory digitally"
      subtitle="A complete solution for production, inventory, dispatch and billing."
      trustPoints={["Production Tracking", "Stock Management", "Dispatch & Billing", "Multi-Plant Ready", "Offline Support"]}
      footerNote="Your data is secure and isolated with enterprise-grade controls."
    >
      <OnboardingStepper current="account" />

      <div className="mb-6">
        <h2 className="text-4xl font-semibold tracking-tight text-[#1E293B]">Create your BrickOps account</h2>
        <p className="mt-2 text-lg text-slate-600">Start managing your business in a few simple steps.</p>
      </div>

      <form className="space-y-6" onSubmit={handleSubmit(onSubmit)}>
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="Business Name" required error={errors.businessName?.message}>
            <input aria-invalid={!!errors.businessName} placeholder="Enter your business name" {...register("businessName")} />
          </Field>
          <Field label="Owner Full Name" required error={errors.ownerName?.message}>
            <input aria-invalid={!!errors.ownerName} placeholder="Enter owner full name" {...register("ownerName")} />
          </Field>
          <Field label="Mobile Number" required error={errors.mobile?.message}>
            <input aria-invalid={!!errors.mobile} inputMode="numeric" placeholder="Enter mobile number" {...register("mobile")} />
          </Field>
          <Field label="Password" required error={errors.password?.message}>
            <div className="relative">
              <input
                aria-invalid={!!errors.password}
                type={showPassword ? "text" : "password"}
                placeholder="Create a secure password"
                {...register("password")}
              />
              <button
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute right-4 top-1/2 -translate-y-1/2 text-sm text-slate-500 hover:text-slate-700"
                onClick={() => setShowPassword((p) => !p)}
                type="button"
              >
                {showPassword ? "Hide" : "Show"}
              </button>
            </div>
            <div className="mt-2">
              <p className="text-xs text-slate-500">
                Password strength: <span className="font-semibold text-[#1E293B]">{strengthLabel}</span>
              </p>
              <div className="mt-2 grid grid-cols-4 gap-2">
                {[0, 1, 2, 3].map((v) => (
                  <span
                    className={`h-1.5 rounded-full ${passwordStrength > v ? "bg-[#C2410C]" : "bg-slate-200"}`}
                    key={v}
                  />
                ))}
              </div>
            </div>
          </Field>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
          <p className="text-base font-semibold text-[#1E293B]">Business Details (Optional)</p>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <Field label="Email Address" error={errors.email?.message}>
              <input aria-invalid={!!errors.email} placeholder="Enter email address" {...register("email")} />
            </Field>
            <Field label="GSTIN" error={errors.gstin?.message}>
              <input aria-invalid={!!errors.gstin} placeholder="Enter GSTIN (optional)" {...register("gstin")} />
            </Field>
          </div>
          <p className="mt-3 text-sm text-slate-500">You can add or update these details later from settings.</p>
        </div>

        <button className="onboard-btn-primary w-full" disabled={registerMutation.isPending} type="submit">
          {registerMutation.isPending ? "Creating account..." : "Create account"}
        </button>
      </form>
    </OnboardingShell>
  );
}

function Field({ label, required, error, children }: { label: string; required?: boolean; error?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-2 block text-sm font-semibold text-[#1E293B]">
        {label} {required ? <span className="text-red-500">*</span> : null}
      </span>
      {children}
      {error ? <p className="mt-1 text-xs text-red-600">{error}</p> : null}
    </label>
  );
}
