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
  identifier: z.string().min(3),
  password: z.string().min(8)
});

type FormData = z.infer<typeof schema>;

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center">Loading...</div>}>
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
            { title: "Production Monitoring", description: "Track recorded factory production", icon: <TrendIcon /> },
            { title: "Inventory Control", description: "Keep raw material and stock connected", icon: <BoxIcon /> },
            { title: "Sales Tracking", description: "Sales, collections and customer dues", icon: <TruckIcon /> },
            { title: "Billing and Ledger", description: "Customer/vendor account history", icon: <LedgerIcon /> },
            { title: "Plant-Level Access", description: "Keep users scoped to allowed operations", icon: <FactoryIcon /> }
          ]}
          footer="BrickOps uses tenant isolation and role-based access controls for account data."
          subtitle="Manage your factory operations with clear, connected records."
          title="Welcome back to BrickOps"
        />
      }
      right={
        <AuthCard>
          <Link
            className="mb-5 inline-flex min-h-11 items-center gap-2 rounded-xl px-2 text-sm font-semibold text-slate-600 transition hover:bg-slate-100 hover:text-[#C2410C] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C2410C] focus-visible:ring-offset-2"
            href="/"
          >
            <span aria-hidden className="text-lg leading-none">←</span>
            <span>Back to Home</span>
          </Link>
          <AuthHeader subtitle="Enter your credentials to access your account." title="Login to your workspace" />

          {purchaseNext ? (
            <div className="mb-5 rounded-2xl border border-orange-200 bg-orange-50 px-4 py-3 text-sm text-orange-950">
              <p className="font-bold">Continue with {selectedPlan.replace(/_/g, " ")} · {selectedCycle === "YEARLY" ? "Annual" : "Monthly"}</p>
              <p className="mt-1 leading-6 text-orange-900">After login, BrickOps will return directly to secure billing review. You will not need to choose the plan again.</p>
            </div>
          ) : null}

          <form className="space-y-4" onSubmit={handleSubmit(onSubmit)}>
            {submitError ? <ErrorState message={submitError} /> : null}
            <label className="block">
              <span className="mb-2 block text-base font-semibold text-[#0F172A]">Email or Mobile</span>
              <div className={`flex h-[56px] items-center gap-3 rounded-xl border px-4 ${errors.identifier ? "border-red-500" : "border-slate-300"}`}>
                <MailIcon />
                <input className="w-full border-0 !ring-0 focus:!ring-0" placeholder="Enter email or mobile number" {...register("identifier")} />
              </div>
              {errors.identifier ? <p className="mt-1 text-sm text-red-600">{errors.identifier.message}</p> : null}
            </label>

            <label className="block">
              <span className="mb-2 block text-base font-semibold text-[#0F172A]">Password</span>
              <div className={`flex h-[56px] items-center gap-3 rounded-xl border px-4 ${errors.password ? "border-red-500" : "border-slate-300"}`}>
                <LockIcon />
                <input className="w-full border-0 !ring-0 focus:!ring-0" type={showPassword ? "text" : "password"} placeholder="Enter your password" {...register("password")} />
                <button aria-label={showPassword ? "Hide password" : "Show password"} className="text-sm font-semibold text-slate-500" onClick={() => setShowPassword((s) => !s)} type="button">{showPassword ? "Hide" : "Show"}</button>
              </div>
              {errors.password ? <p className="mt-1 text-sm text-red-600">{errors.password.message}</p> : null}
            </label>

            <div className="flex justify-end">
              <Link href="/contact" className="text-sm font-semibold text-[#C2410C]">Need login help?</Link>
            </div>

            <ButtonLoader className="onboard-btn-primary mt-2 w-full" isLoading={login.isPending} loadingText="Logging in..." tone="light" type="submit">
              {purchaseNext ? "Login & continue to checkout" : "Login to BrickOps"}
            </ButtonLoader>
          </form>
          <AuthFooter>
            <p className="text-center text-base text-slate-600">
              Don&apos;t have an account? <Link className="font-semibold text-[#C2410C]" href={registerHref}>Choose a Plan</Link>
            </p>
          </AuthFooter>
        </AuthCard>
      }
    />
  );
}

function SvgBase({ children }: { children: ReactNode }) { return <svg className="h-6 w-6 text-white" fill="none" viewBox="0 0 24 24">{children}</svg>; }
function TrendIcon() { return <SvgBase><path d="M4 16l5-5 3 3 7-7M14 7h5v5" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" /></SvgBase>; }
function BoxIcon() { return <SvgBase><path d="M3 8 12 3l9 5-9 5-9-5Zm0 0v8l9 5 9-5V8" stroke="currentColor" strokeLinejoin="round" strokeWidth="1.8" /></SvgBase>; }
function TruckIcon() { return <SvgBase><path d="M3 7h11v8H3zM14 10h4l3 3v2h-7zM7 17h0M17 17h0" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" /></SvgBase>; }
function LedgerIcon() { return <SvgBase><path d="M5 4h14v16H5zM9 8h6M9 12h6M9 16h4" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" /></SvgBase>; }
function FactoryIcon() { return <SvgBase><path d="M3 20V9l5 3V9l5 3V6h8v14H3Z" stroke="currentColor" strokeLinejoin="round" strokeWidth="1.8" /></SvgBase>; }
function InputIconBase({ children }: { children: ReactNode }) { return <svg className="h-6 w-6 text-slate-500" fill="none" viewBox="0 0 24 24">{children}</svg>; }
function MailIcon() { return <InputIconBase><rect height="14" rx="2" stroke="currentColor" strokeWidth="1.8" width="18" x="3" y="5" /><path d="m4 7 8 6 8-6" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" /></InputIconBase>; }
function LockIcon() { return <InputIconBase><rect height="10" rx="2" stroke="currentColor" strokeWidth="1.8" width="14" x="5" y="10" /><path d="M8 10V8a4 4 0 1 1 8 0v2" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" /></InputIconBase>; }
