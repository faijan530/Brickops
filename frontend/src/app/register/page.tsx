"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState, type ReactNode } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { OnboardingShell } from "@/components/onboarding/onboarding-shell";
import { OnboardingStepper } from "@/components/onboarding/onboarding-stepper";
import { ButtonLoader } from "@/components/ui/loading";
import { useRegisterBusiness } from "@/modules/auth/hooks";
import { fetchPublicPlans, type PublicPlan } from "@/modules/marketing/public-api";
import { errorMapper } from "@/utils/error";

const schema = z.object({
  businessName: z.string().trim().min(2, "Enter your business name"),
  ownerName: z.string().trim().min(2, "Enter owner name"),
  mobile: z.string().regex(/^[6-9]\d{9}$/, "Enter a valid 10-digit Indian mobile number"),
  password: z.string().min(8, "Password must be at least 8 characters"),
  email: z.string().email("Enter a valid email").optional().or(z.literal("")),
  gstin: z.string().regex(/^[0-9A-Z]{15}$/, "Enter a valid 15-character GSTIN").optional().or(z.literal(""))
});

type FormData = z.infer<typeof schema>;
type Cycle = "MONTHLY" | "YEARLY";
type PlanDetailsState = "loading" | "ready" | "unavailable";

export default function RegisterPage() {
  return (
    <Suspense fallback={<div className="flex min-h-screen items-center justify-center text-slate-600">Loading...</div>}>
      <RegisterContent />
    </Suspense>
  );
}

function RegisterContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const registerMutation = useRegisterBusiness();
  const [showPassword, setShowPassword] = useState(false);
  const [planDetails, setPlanDetails] = useState<PublicPlan | null>(null);
  const [planDetailsState, setPlanDetailsState] = useState<PlanDetailsState>("loading");
  const { register, handleSubmit, setError, watch, formState: { errors } } = useForm<FormData>({ resolver: zodResolver(schema) });

  const rawPlan = searchParams.get("plan")?.trim().toUpperCase() ?? "";
  const selectedPlan = /^[A-Z0-9_-]{2,40}$/.test(rawPlan) && rawPlan !== "LEGACY" ? rawPlan : null;
  const selectedCycle: Cycle = searchParams.get("cycle") === "MONTHLY" ? "MONTHLY" : "YEARLY";
  const checkoutNext = selectedPlan && selectedPlan !== "FREE"
    ? `/checkout?plan=${encodeURIComponent(selectedPlan)}&cycle=${selectedCycle}`
    : "/onboarding/plant";
  const loginHref = selectedPlan
    ? `/login?plan=${encodeURIComponent(selectedPlan)}&cycle=${selectedCycle}&next=${encodeURIComponent(checkoutNext)}`
    : "/login";

  useEffect(() => {
    let active = true;
    if (!selectedPlan) {
      setPlanDetails(null);
      setPlanDetailsState("unavailable");
      return () => {
        active = false;
      };
    }

    setPlanDetailsState("loading");
    void fetchPublicPlans()
      .then((plans) => {
        if (!active) return;
        const matchedPlan = plans.find((plan) => plan.code.toUpperCase() === selectedPlan) ?? null;
        setPlanDetails(matchedPlan);
        setPlanDetailsState(matchedPlan ? "ready" : "unavailable");
      })
      .catch(() => {
        if (!active) return;
        setPlanDetails(null);
        setPlanDetailsState("unavailable");
      });

    return () => {
      active = false;
    };
  }, [selectedPlan]);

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

  if (!selectedPlan) {
    return (
      <OnboardingShell
        title="Choose a BrickOps plan first"
        subtitle="Every new BrickOps account starts with the plan you select. If that plan includes trial days or a free offer, it is applied automatically after registration."
        trustPoints={["Trial days set per plan", "Secure plan validation", "Your data stays isolated", "No surprise billing"]}
        footerNote="Plan, price and trial eligibility are always validated by the BrickOps server."
      >
        <div className="rounded-3xl border border-orange-200 bg-orange-50 p-6 sm:p-8">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-orange-700">Plan required</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950">Select a plan before creating your account</h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-700">Choose the plan that fits your plant; the current trial period or free offer, if available, will be applied automatically.</p>
          <Link className="mt-6 inline-flex min-h-12 items-center justify-center rounded-2xl bg-[#C2410C] px-6 text-sm font-bold text-white hover:bg-orange-800" href="/pricing">View BrickOps Plans</Link>
          <p className="mt-5 text-sm text-slate-600">Already have an account? <Link className="font-semibold text-[#C2410C]" href="/login">Login</Link></p>
        </div>
      </OnboardingShell>
    );
  }

  const selectedPrice = planDetails?.prices.find((price) => price.billingCycle === selectedCycle) ?? null;
  const planName = planDetails?.name ?? selectedPlan.replace(/_/g, " ");
  const cycleLabel = selectedCycle === "YEARLY" ? "Annual" : "Monthly";
  const trialDays = planDetails?.trialDays ?? 0;
  const hasTrial = planDetailsState === "ready" && trialDays > 0;
  const isFreePlan = planDetailsState === "ready" && (planDetails?.code === "FREE" || selectedPrice?.amount === 0);
  const trialLabel = `${trialDays}-day free trial`;
  const shellSubtitle = planDetailsState === "ready"
    ? hasTrial
      ? `Create one secure account and start ${planName} with a ${trialDays}-day free trial. No card required to begin.`
      : isFreePlan
        ? `Create one secure account and start ${planName} immediately. No card or UPI payment is required.`
        : `Create one secure account, then continue to secure payment to activate ${planName}.`
    : "Create one secure account. BrickOps verifies the latest plan price and trial before activation.";
  const submitLabel = planDetailsState === "ready"
    ? hasTrial
      ? `Create account & start ${trialDays}-day trial`
      : isFreePlan
        ? "Create account & start free plan"
        : "Create account & continue to payment"
    : "Create account & continue";

  const onSubmit = async (data: FormData) => {
    try {
      const result = await registerMutation.mutateAsync({
        businessName: data.businessName.trim(),
        ownerName: data.ownerName.trim(),
        mobile: data.mobile,
        password: data.password,
        email: data.email || undefined,
        gstin: data.gstin || null,
        planCode: selectedPlan,
        billingCycle: selectedCycle
      });

      if (result.subscription.requiresPaymentBeforeUse) {
        router.replace(checkoutNext);
        return;
      }
      if (!result.onboarding.plantSetupCompleted) {
        router.replace("/onboarding/plant");
        return;
      }
      if (!result.onboarding.masterSetupCompleted) {
        router.replace("/onboarding/setup");
        return;
      }
      router.replace("/dashboard");
    } catch (error) {
      const mapped = errorMapper(error);
      if (mapped.code === "AUTH_DUPLICATE_ACCOUNT") {
        setError("mobile", { type: "server", message: "This mobile number or email is already registered. Please login." });
        return;
      }
      setError("businessName", { type: "server", message: mapped.userMessage || "Unable to create account. Please try again." });
    }
  };

  return (
    <OnboardingShell
      title="Manage your brick factory digitally"
      subtitle={shellSubtitle}
      trustPoints={["Production Tracking", "Stock Management", "Sales & Billing", "Role-based Access", "Plant-level Records"]}
      footerNote="Your selected plan, price and trial period are verified by BrickOps before your subscription is created."
    >
      <OnboardingStepper current="account" />

      <div className="mb-6 rounded-2xl border border-orange-200 bg-orange-50 px-4 py-3 text-sm text-orange-950">
        <p className="font-bold">
          Selected plan: {planName} · {cycleLabel}{selectedPrice ? ` · ${formatPlanPrice(selectedPrice.amount, selectedPrice.currency, selectedCycle)}` : ""}
        </p>
        {planDetailsState === "loading" ? (
          <p className="mt-1 leading-6 text-orange-900">Loading the current price and trial details from BrickOps...</p>
        ) : planDetailsState === "ready" ? (
          hasTrial ? (
            <p className="mt-1 leading-6 text-orange-900"><strong>{trialLabel}</strong> · No card required. Your trial starts immediately after your account is created.</p>
          ) : isFreePlan ? (
            <p className="mt-1 leading-6 text-orange-900"><strong>Free plan</strong> · No card or UPI required. Your account starts immediately after registration.</p>
          ) : (
            <p className="mt-1 leading-6 text-orange-900"><strong>Payment required before access.</strong> Create your account first, then continue to secure payment to activate BrickOps.</p>
          )
        ) : (
          <p className="mt-1 leading-6 text-orange-900">Current plan details could not be displayed right now. BrickOps will verify the latest price and trial eligibility securely when you continue.</p>
        )}
      </div>

      <div className="mb-6">
        <h1 className="text-3xl font-semibold tracking-tight text-[#1E293B] sm:text-4xl">Create your BrickOps account</h1>
        <p className="mt-2 text-base text-slate-600 sm:text-lg">Account setup takes only the details needed to start safely.</p>
      </div>

      <form className="space-y-6" onSubmit={handleSubmit(onSubmit)}>
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="Business Name" required error={errors.businessName?.message}><input className={inputClass(!!errors.businessName)} autoComplete="organization" placeholder="Enter business name" {...register("businessName")} /></Field>
          <Field label="Owner Full Name" required error={errors.ownerName?.message}><input className={inputClass(!!errors.ownerName)} autoComplete="name" placeholder="Enter owner name" {...register("ownerName")} /></Field>
          <Field label="Mobile Number" required error={errors.mobile?.message}><input className={inputClass(!!errors.mobile)} autoComplete="tel" inputMode="numeric" maxLength={10} placeholder="10-digit mobile number" {...register("mobile")} /></Field>
          <Field label="Password" required error={errors.password?.message}>
            <div className="relative">
              <input className={`${inputClass(!!errors.password)} pr-20`} autoComplete="new-password" type={showPassword ? "text" : "password"} placeholder="Minimum 8 characters" {...register("password")} />
              <button className="absolute right-3 top-1/2 min-h-9 -translate-y-1/2 rounded-lg px-2 text-xs font-semibold text-slate-600 hover:bg-slate-100" type="button" onClick={() => setShowPassword((value) => !value)}>{showPassword ? "Hide" : "Show"}</button>
            </div>
            <p className="mt-2 text-xs text-slate-500">Password strength: <span className="font-semibold text-slate-700">{strengthLabel}</span></p>
          </Field>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:p-5">
          <p className="text-base font-semibold text-[#1E293B]">Business Details <span className="text-sm font-normal text-slate-500">(optional)</span></p>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <Field label="Email Address" error={errors.email?.message}><input className={inputClass(!!errors.email)} autoComplete="email" inputMode="email" placeholder="name@business.com" {...register("email")} /></Field>
            <Field label="GSTIN" error={errors.gstin?.message}><input className={inputClass(!!errors.gstin)} autoCapitalize="characters" maxLength={15} placeholder="15-character GSTIN" {...register("gstin")} /></Field>
          </div>
          <p className="mt-4 text-xs leading-5 text-slate-500">You can add or update optional billing details later. GSTIN is not required to create your BrickOps account.</p>
        </div>

        <ButtonLoader className="onboard-btn-primary w-full" isLoading={registerMutation.isPending} loadingText="Creating account..." tone="light" type="submit">{submitLabel}</ButtonLoader>
        <p className="text-center text-sm text-slate-500">By creating an account, you agree to our <Link className="font-semibold text-[#C2410C] underline underline-offset-2" href="/terms">Terms of Service</Link> and <Link className="font-semibold text-[#C2410C] underline underline-offset-2" href="/privacy">Privacy Policy</Link>.</p>
        <p className="text-center text-sm text-slate-600">Already have an account? <Link className="font-semibold text-[#C2410C]" href={loginHref}>Login</Link></p>
      </form>
    </OnboardingShell>
  );
}

function formatPlanPrice(amount: number, currency: string, cycle: Cycle) {
  const hasFraction = Math.round(amount * 100) % 100 !== 0;
  const value = new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency,
    minimumFractionDigits: hasFraction ? 2 : 0,
    maximumFractionDigits: hasFraction ? 2 : 0
  }).format(amount);
  return `${value}/${cycle === "YEARLY" ? "year" : "month"}`;
}

function inputClass(hasError: boolean) {
  return `min-h-[52px] w-full rounded-2xl border bg-white px-4 text-sm text-slate-900 outline-none transition focus:ring-4 ${hasError ? "border-red-500 focus:border-red-500 focus:ring-red-100" : "border-slate-300 focus:border-[#C2410C] focus:ring-orange-100"}`;
}

function Field({ label, required, error, children }: { label: string; required?: boolean; error?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-2 block text-sm font-semibold text-[#1E293B]">{label} {required ? <span className="text-red-500">*</span> : null}</span>
      {children}
      {error ? <p className="mt-1 text-xs text-red-600">{error}</p> : null}
    </label>
  );
}
