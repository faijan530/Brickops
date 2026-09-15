"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ReactNode, Suspense, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { AuthBrandPanel } from "@/components/auth/AuthBrandPanel";
import { AuthCard } from "@/components/auth/AuthCard";
import { AuthFooter } from "@/components/auth/AuthFooter";
import { AuthHeader } from "@/components/auth/AuthHeader";
import { AuthLayout } from "@/components/auth/AuthLayout";
import { ErrorState } from "@/components/feedback";
import { ButtonLoader } from "@/components/ui/loading";
import { useLogin } from "@/modules/auth/hooks";
import { getMySubscription } from "@/modules/subscription/api";
import { getErrorMessage } from "@/utils/error";

const schema = z.object({
  identifier: z.string().min(3, "Please enter a valid email or mobile number"),
  password: z.string().min(8, "Password must be at least 8 characters")
});

type FormData = z.infer<typeof schema>;

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center bg-[#F8FAFC]">Loading...</div>}>
      <LoginContent />
    </Suspense>
  );
}

function LoginContent() {
  const { register, handleSubmit, formState: { errors } } = useForm<FormData>({ resolver: zodResolver(schema) });
  const login = useLogin();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [showPassword, setShowPassword] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const rawPlan = (searchParams.get("plan") ?? "").trim().toUpperCase();
  const selectedPlan = /^[A-Z0-9_-]{2,40}$/.test(rawPlan) && !["FREE", "LEGACY"].includes(rawPlan) ? rawPlan : "";
  const selectedCycle = searchParams.get("cycle") === "MONTHLY" ? "MONTHLY" : "YEARLY";
  const requestedNext = searchParams.get("next");
  const purchaseNext = requestedNext?.startsWith("/checkout")
    ? requestedNext
    : selectedPlan
      ? `/checkout?plan=${encodeURIComponent(selectedPlan)}&cycle=${selectedCycle}`
      : null;
  const registerHref = selectedPlan
    ? `/register?plan=${encodeURIComponent(selectedPlan)}&cycle=${selectedCycle}${purchaseNext ? `&next=${encodeURIComponent(purchaseNext)}` : ""}`
    : "/pricing";

  const onSubmit = async (data: FormData) => {
    setSubmitError(null);
    try {
      const result = await login.mutateAsync(data);

      if (purchaseNext) {
        router.push(purchaseNext);
        return;
      }

      // Subscription state is checked before any onboarding/plant route is opened.
      // Expired trials and cancelled subscriptions must reach billing recovery without
      // first firing normal operational API calls.
      const subscription = await getMySubscription();
      if (!["TRIAL", "ACTIVE", "GRACE"].includes(subscription.effectiveStatus)) {
        router.replace("/dashboard/subscription");
        return;
      }

      if (!result.onboarding?.plantSetupCompleted) {
        router.push("/onboarding/plant");
        return;
      }
      if (!result.onboarding?.masterSetupCompleted) {
        router.push("/onboarding/setup");
        return;
      }
      router.push("/dashboard");
    } catch (error) {
      setSubmitError(getErrorMessage(error, "Invalid credentials. Please try again."));
    }
  };

  return (
    <AuthLayout
      left={
        <AuthBrandPanel
          badge="Smart ERP for Brick Factories"
          features={[
            { title: "Production Monitoring", description: "Track recorded factory production in real time.", icon: <TrendIcon /> },
            { title: "Inventory Control", description: "Keep raw material and stock connected.", icon: <BoxIcon /> },
            { title: "Sales Tracking", description: "Monitor sales, collections and customer dues.", icon: <TruckIcon /> },
            { title: "Billing and Ledger", description: "Maintain customer and vendor account history.", icon: <LedgerIcon /> },
            { title: "Plant-Level Access", description: "Keep users scoped to allowed operations.", icon: <FactoryIcon /> }
          ]}
          footer="BrickOps uses tenant isolation and role-based access controls to keep your data secure."
          subtitle="Manage your factory operations with clarity, control and confidence."
          title="Welcome back"
        />
      }
      right={
        <AuthCard>
          {/* Top navigation row: Back to home + Mobile branding */}
          <div className="mb-6 flex items-center justify-between sm:mb-7">
            <Link
              className="group inline-flex items-center gap-2 text-sm font-medium text-slate-600 transition hover:text-[#E9500E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E9500E] rounded-md px-1 py-0.5"
              href="/"
            >
              <span aria-hidden className="text-base transition group-hover:-translate-x-0.5">←</span>
              <span>Back to home</span>
            </Link>

            {/* Mobile / Tablet brand header when left panel is hidden */}
            <div className="lg:hidden">
              <img src="/logo_light_bg.png" alt="BrickOps Logo" className="h-7 w-auto object-contain" />
            </div>
          </div>

          <AuthHeader
            subtitle="Enter your credentials to access your account."
            title="Login to your workspace"
          />

          {purchaseNext ? (
            <div className="mb-6 rounded-2xl border border-orange-200 bg-orange-50 px-4 py-3 text-sm text-orange-950">
              <p className="font-bold">Continue with {selectedPlan.replace(/_/g, " ")} · {selectedCycle === "YEARLY" ? "Annual" : "Monthly"}</p>
              <p className="mt-1 leading-6 text-orange-900">After login, BrickOps will return directly to secure billing review. You will not need to choose the plan again.</p>
            </div>
          ) : null}

          <form className="space-y-5" onSubmit={handleSubmit(onSubmit)}>
            {submitError ? <ErrorState message={submitError} /> : null}

            {/* Email or Mobile Field */}
            <div>
              <label htmlFor="identifier" className="mb-2 block text-sm font-semibold text-[#0F172A]">
                Email or Mobile
              </label>
              <div
                className={`flex h-[54px] w-full items-center gap-3 rounded-xl border bg-white px-4 transition ${
                  errors.identifier
                    ? "border-red-500 ring-2 ring-red-100"
                    : "border-slate-300 hover:border-slate-400 focus-within:border-[#E9500E] focus-within:ring-2 focus-within:ring-[#E9500E]/15"
                }`}
              >
                <span className="shrink-0 text-slate-400">
                  <MailIcon />
                </span>
                <input
                  id="identifier"
                  className="w-full !h-auto !min-h-0 !border-0 !rounded-none !bg-transparent !p-0 text-base text-slate-900 placeholder:text-slate-400 !outline-none !ring-0 focus:!ring-0"
                  placeholder="Enter email or mobile number"
                  autoComplete="username"
                  {...register("identifier")}
                />
              </div>
              {errors.identifier ? (
                <p className="mt-1.5 text-xs font-medium text-red-600">{errors.identifier.message}</p>
              ) : null}
            </div>

            {/* Password Field */}
            <div>
              <div className="mb-2 flex items-center justify-between gap-3">
                <label htmlFor="password" className="block text-sm font-semibold text-[#0F172A]">
                  Password
                </label>
                <Link
                  href="/forgot-password"
                  className="text-sm font-semibold text-[#E9500E] transition hover:text-[#D44407] hover:underline"
                >
                  Forgot password?
                </Link>
              </div>
              <div
                className={`flex h-[54px] w-full items-center gap-3 rounded-xl border bg-white px-4 transition ${
                  errors.password
                    ? "border-red-500 ring-2 ring-red-100"
                    : "border-slate-300 hover:border-slate-400 focus-within:border-[#E9500E] focus-within:ring-2 focus-within:ring-[#E9500E]/15"
                }`}
              >
                <span className="shrink-0 text-slate-400">
                  <LockIcon />
                </span>
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  className="w-full !h-auto !min-h-0 !border-0 !rounded-none !bg-transparent !p-0 text-base text-slate-900 placeholder:text-slate-400 !outline-none !ring-0 focus:!ring-0"
                  placeholder="Enter your password"
                  autoComplete="current-password"
                  {...register("password")}
                />
                <button
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded px-1.5 py-1 text-xs font-medium text-slate-500 transition hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E9500E]"
                  onClick={() => setShowPassword((s) => !s)}
                  type="button"
                >
                  {showPassword ? <EyeOffIcon /> : <EyeIcon />}
                  <span>{showPassword ? "Hide" : "Show"}</span>
                </button>
              </div>
              {errors.password ? (
                <p className="mt-1.5 text-xs font-medium text-red-600">{errors.password.message}</p>
              ) : null}
            </div>

            {/* Primary Login CTA */}
            <div className="pt-2">
              <ButtonLoader
                className="flex h-[54px] w-full items-center justify-center gap-2 rounded-xl bg-[#E9500E] px-6 text-base font-semibold text-white shadow-sm transition hover:bg-[#D44407] active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E9500E] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
                isLoading={login.isPending}
                loadingText="Logging in..."
                tone="light"
                type="submit"
              >
                <span>{purchaseNext ? "Login & continue to checkout" : "Login to BrickOps"}</span>
                <span aria-hidden>→</span>
              </ButtonLoader>
            </div>
          </form>

          {/* OR Divider */}
          <div className="relative my-7">
            <div className="absolute inset-0 flex items-center" aria-hidden="true">
              <div className="w-full border-t border-slate-200" />
            </div>
            <div className="relative flex justify-center text-xs">
              <span className="bg-white px-3 font-semibold uppercase tracking-wider text-slate-400">
                OR
              </span>
            </div>
          </div>

          {/* Choose a plan footer */}
          <AuthFooter>
            <p className="text-center text-sm sm:text-base text-slate-600">
              Don&apos;t have an account?{" "}
              <Link className="font-semibold text-[#E9500E] hover:text-[#D44407] hover:underline transition ml-1 inline-flex items-center gap-1" href={registerHref}>
                <span>Choose a plan</span>
                <span aria-hidden>→</span>
              </Link>
            </p>
          </AuthFooter>

          {/* Mobile / Tablet secondary trust indicator */}
          <div className="mt-8 pt-5 border-t border-slate-100 lg:hidden flex items-center justify-center gap-2 text-xs text-slate-500 text-center">
            <svg className="h-4 w-4 text-slate-400 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
            </svg>
            <span>Tenant isolation & role-based security</span>
          </div>
        </AuthCard>
      }
    />
  );
}

function SvgBase({ children }: { children: ReactNode }) {
  return <svg className="h-5 w-5 text-white" fill="none" viewBox="0 0 24 24">{children}</svg>;
}
function TrendIcon() {
  return <SvgBase><path d="M4 16l5-5 3 3 7-7M14 7h5v5" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" /></SvgBase>;
}
function BoxIcon() {
  return <SvgBase><path d="M3 8 12 3l9 5-9 5-9-5Zm0 0v8l9 5 9-5V8" stroke="currentColor" strokeLinejoin="round" strokeWidth="2" /></SvgBase>;
}
function TruckIcon() {
  return <SvgBase><path d="M3 7h11v8H3zM14 10h4l3 3v2h-7zM7 17h0M17 17h0" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" /></SvgBase>;
}
function LedgerIcon() {
  return <SvgBase><path d="M5 4h14v16H5zM9 8h6M9 12h6M9 16h4" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" /></SvgBase>;
}
function FactoryIcon() {
  return <SvgBase><path d="M3 20V9l5 3V9l5 3V6h8v14H3Z" stroke="currentColor" strokeLinejoin="round" strokeWidth="2" /></SvgBase>;
}

function InputIconBase({ children }: { children: ReactNode }) {
  return <svg className="h-5 w-5 text-slate-400" fill="none" viewBox="0 0 24 24">{children}</svg>;
}
function MailIcon() {
  return <InputIconBase><rect height="14" rx="2" stroke="currentColor" strokeWidth="1.8" width="18" x="3" y="5" /><path d="m4 7 8 6 8-6" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" /></InputIconBase>;
}
function LockIcon() {
  return <InputIconBase><rect height="10" rx="2" stroke="currentColor" strokeWidth="1.8" width="14" x="5" y="10" /><path d="M8 10V8a4 4 0 1 1 8 0v2" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" /></InputIconBase>;
}
function EyeIcon() {
  return (
    <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.8">
      <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
    </svg>
  );
}
function EyeOffIcon() {
  return (
    <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.8">
      <path strokeLinecap="round" strokeLinejoin="round" d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l18 18" />
    </svg>
  );
}