"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ReactNode, Suspense, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { OnboardingShell } from "@/components/onboarding/onboarding-shell";
import { OnboardingStepper } from "@/components/onboarding/onboarding-stepper";
import { ButtonLoader } from "@/components/ui/loading";
import { useRegisterBusiness } from "@/modules/auth/hooks";
import { errorMapper } from "@/utils/error";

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
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center">Loading...</div>}>
      <RegisterContent />
    </Suspense>
  );
}

function RegisterContent() {
  const { register, handleSubmit, setError, watch, formState: { errors } } = useForm<FormData>({ resolver: zodResolver(schema) });
  const registerMutation = useRegisterBusiness();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [showPassword, setShowPassword] = useState(false);
  const password = watch("password") ?? "";

  const selectedPlan = (searchParams.get("plan") ?? "FREE").trim().toUpperCase();
  const selectedCycle = searchParams.get("cycle") === "MONTHLY" ? "MONTHLY" : "YEARLY";
  const requestedNext = searchParams.get("next");
  const checkoutNext = requestedNext?.startsWith("/checkout")
    ? requestedNext
    : `/checkout?plan=${encodeURIComponent(selectedPlan)}&cycle=${selectedCycle}`;
  const isPaidSelection = selectedPlan !== "FREE";
  const loginHref = isPaidSelection
    ? `/login?plan=${encodeURIComponent(selectedPlan)}&cycle=${selectedCycle}&next=${encodeURIComponent(checkoutNext)}`
    : "/login";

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

      if (isPaidSelection) {
        router.push(checkoutNext);
        return;
      }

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
      const mapped = errorMapper(error);
      if (mapped.code === "AUTH_DUPLICATE_ACCOUNT") {
        setError("mobile", { type: "server", message: "Mobile number already registered" });
        setError("email", { type: "server", message: "Email already registered" });
        return;
      }
      setError("businessName", { type: "server", message: mapped.userMessage || "Unable to create account. Please try again." });
    }
  };

  return (
    <OnboardingShell
      title="Manage your brick factory digitally"
      subtitle="A complete solution for production, inventory, sales and billing."
      trustPoints={["Production Tracking", "Stock Management", "Sales & Billing", "Role-based Access", "Plant-level Records"]}
      footerNote="Your BrickOps account keeps tenant records isolated with role-based access controls."
    >
      <OnboardingStepper current="account" />

      {isPaidSelection ? (
        <div className="mb-6 rounded-2xl border border-orange-200 bg-orange-50 px-4 py-3 text-sm text-orange-950">
          <p className="font-bold">Selected plan: {selectedPlan.replace(/_/g, " ")} · {selectedCycle === "YEARLY" ? "Annual" : "Monthly"}</p>
          <p className="mt-1 leading-6 text-orange-900">Create your account once, then BrickOps will continue directly to secure billing review. You will not need to choose the plan again.</p>
        </div>
      ) : (
        <div className="mb-6 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
          <p className="font-bold">FREE plan · ₹0 · No card required</p>
          <p className="mt-1 leading-6">Your FREE subscription is created automatically with the account, then you can continue to factory setup.</p>
        </div>
      )}

      <div className="mb-6">
        <h2 className="text-4xl font-semibold tracking-tight text-[#1E293B]">Create your BrickOps account</h2>
        <p className="mt-2 text-lg text-slate-600">Start managing your business in a few simple steps.</p>
      </div>

      <form className="space-y-6" onSubmit={handleSubmit(onSubmit)}>
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="Business Name" required error={errors.businessName?.message}>
            <InputWithIcon ariaInvalid={!!errors.businessName} icon={<BusinessIcon />} placeholder="Enter your business name" {...register("businessName")} />
          </Field>
          <Field label="Owner Full Name" required error={errors.ownerName?.message}>
            <InputWithIcon ariaInvalid={!!errors.ownerName} icon={<UserIcon />} placeholder="Enter owner full name" {...register("ownerName")} />
          </Field>
          <Field label="Mobile Number" required error={errors.mobile?.message}>
            <div className={`flex overflow-hidden rounded-2xl border ${errors.mobile ? "border-red-500" : "border-slate-300"} focus-within:border-[#C2410C] focus-within:ring-4 focus-within:ring-orange-100`}>
              <div className="flex min-h-[52px] items-center gap-2 border-r border-slate-200 bg-slate-50 px-3 text-slate-600">
                <MobileIcon />
                <span className="text-sm font-semibold">+91</span>
              </div>
              <input
                aria-invalid={!!errors.mobile}
                className="w-full border-0 !ring-0 focus:!ring-0"
                inputMode="numeric"
                placeholder="Enter mobile number"
                {...register("mobile")}
              />
            </div>
          </Field>
          <Field label="Password" required error={errors.password?.message}>
            <div className="relative">
              <InputWithIcon
                aria-invalid={!!errors.password}
                ariaInvalid={!!errors.password}
                icon={<LockIcon />}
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
                {showPassword ? <EyeOffIcon /> : <EyeIcon />}
              </button>
            </div>
            <div className="mt-2">
              <p className="text-xs text-slate-500">
                Password strength: <span className={`font-semibold ${passwordStrength <= 1 ? "text-red-600" : passwordStrength <= 2 ? "text-amber-600" : "text-emerald-600"}`}>{strengthLabel}</span>
              </p>
              <div className="mt-2 grid grid-cols-4 gap-2">
                {[0, 1, 2, 3].map((v) => (
                  <span
                    className={`h-1.5 rounded-full ${passwordStrength > v ? (passwordStrength <= 1 ? "bg-red-500" : passwordStrength <= 2 ? "bg-amber-500" : "bg-emerald-500") : "bg-slate-200"}`}
                    key={v}
                  />
                ))}
              </div>
            </div>
          </Field>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:p-5">
          <p className="text-base font-semibold text-[#1E293B]">Business Details (Optional)</p>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <Field label="Email Address" error={errors.email?.message}>
              <InputWithIcon ariaInvalid={!!errors.email} icon={<MailIcon />} placeholder="Enter email address" {...register("email")} />
            </Field>
            <Field label="GSTIN" error={errors.gstin?.message}>
              <InputWithIcon ariaInvalid={!!errors.gstin} icon={<DocIcon />} placeholder="Enter GSTIN (optional)" {...register("gstin")} />
            </Field>
          </div>
          <div className="mt-4 rounded-2xl border border-orange-200 bg-orange-50 px-4 py-3 text-sm text-orange-900">
            You can add or update these details later from settings.
          </div>
        </div>

        <ButtonLoader className="onboard-btn-primary w-full" isLoading={registerMutation.isPending} loadingText="Creating account..." tone="light" type="submit">
          {isPaidSelection ? "Create account & continue" : "Create FREE account"}
        </ButtonLoader>
        <p className="text-center text-sm text-slate-500">
          By creating an account, you agree to our <Link className="font-semibold text-[#C2410C] underline underline-offset-2" href="/terms">Terms of Service</Link> and <Link className="font-semibold text-[#C2410C] underline underline-offset-2" href="/privacy">Privacy Policy</Link>.
        </p>
        <p className="text-center text-sm text-slate-600">
          Already have an account? <Link className="font-semibold text-[#C2410C]" href={loginHref}>Login</Link>
        </p>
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

function InputWithIcon({
  icon,
  ariaInvalid,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & { icon: ReactNode; ariaInvalid?: boolean }) {
  return (
    <div className={`flex items-center gap-3 rounded-2xl border px-3 ${ariaInvalid ? "border-red-500" : "border-slate-300"} focus-within:border-[#C2410C] focus-within:ring-4 focus-within:ring-orange-100`}>
      <span className="text-slate-500">{icon}</span>
      <input className="w-full border-0 !ring-0 focus:!ring-0" {...props} />
    </div>
  );
}

function BusinessIcon() {
  return (
    <svg aria-hidden className="h-5 w-5" fill="none" viewBox="0 0 24 24">
      <path d="M4 20V7l8-3 8 3v13" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" />
      <path d="M9 20v-3h6v3M8 10h.01M12 10h.01M16 10h.01M8 14h.01M12 14h.01M16 14h.01" stroke="currentColor" strokeLinecap="round" strokeWidth="1.8" />
    </svg>
  );
}
function UserIcon() {
  return (
    <svg aria-hidden className="h-5 w-5" fill="none" viewBox="0 0 24 24">
      <path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z" stroke="currentColor" strokeWidth="1.8" />
      <path d="M5 20c1.8-3.1 4.1-4.5 7-4.5s5.2 1.4 7 4.5" stroke="currentColor" strokeLinecap="round" strokeWidth="1.8" />
    </svg>
  );
}
function MobileIcon() {
  return (
    <svg aria-hidden className="h-5 w-5" fill="none" viewBox="0 0 24 24">
      <rect height="16" rx="2.5" stroke="currentColor" strokeWidth="1.8" width="10" x="7" y="4" />
      <path d="M11 17h2" stroke="currentColor" strokeLinecap="round" strokeWidth="1.8" />
    </svg>
  );
}
function LockIcon() {
  return (
    <svg aria-hidden className="h-5 w-5" fill="none" viewBox="0 0 24 24">
      <rect height="10" rx="2" stroke="currentColor" strokeWidth="1.8" width="14" x="5" y="10" />
      <path d="M8 10V8a4 4 0 1 1 8 0v2" stroke="currentColor" strokeLinecap="round" strokeWidth="1.8" />
    </svg>
  );
}
function MailIcon() {
  return (
    <svg aria-hidden className="h-5 w-5" fill="none" viewBox="0 0 24 24">
      <rect height="14" rx="2" stroke="currentColor" strokeWidth="1.8" width="18" x="3" y="5" />
      <path d="m4 7 8 6 8-6" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" />
    </svg>
  );
}
function DocIcon() {
  return (
    <svg aria-hidden className="h-5 w-5" fill="none" viewBox="0 0 24 24">
      <rect height="16" rx="2" stroke="currentColor" strokeWidth="1.8" width="12" x="6" y="4" />
      <path d="M9 9h6M9 13h6M9 17h4" stroke="currentColor" strokeLinecap="round" strokeWidth="1.8" />
    </svg>
  );
}
function EyeIcon() {
  return (
    <svg aria-hidden className="h-5 w-5" fill="none" viewBox="0 0 24 24">
      <path d="M2.5 12S6 6.5 12 6.5 21.5 12 21.5 12 18 17.5 12 17.5 2.5 12 2.5 12Z" stroke="currentColor" strokeWidth="1.8" />
      <circle cx="12" cy="12" r="2.5" stroke="currentColor" strokeWidth="1.8" />
    </svg>
  );
}
function EyeOffIcon() {
  return (
    <svg aria-hidden className="h-5 w-5" fill="none" viewBox="0 0 24 24">
      <path d="M3 3l18 18" stroke="currentColor" strokeLinecap="round" strokeWidth="1.8" />
      <path d="M10.6 6.8A9.7 9.7 0 0 1 12 6.5C18 6.5 21.5 12 21.5 12a15.2 15.2 0 0 1-3.2 3.9M6.1 6.1A15 15 0 0 0 2.5 12S6 17.5 12 17.5c1 0 2-.2 2.9-.6" stroke="currentColor" strokeLinecap="round" strokeWidth="1.8" />
    </svg>
  );
}
