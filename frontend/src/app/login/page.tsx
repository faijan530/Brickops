"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ReactNode, useState } from "react";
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
import { getErrorMessage } from "@/utils/error";

const schema = z.object({
  identifier: z.string().min(3),
  password: z.string().min(8)
});

type FormData = z.infer<typeof schema>;

export default function LoginPage() {
  const { register, handleSubmit, formState: { errors } } = useForm<FormData>({ resolver: zodResolver(schema) });
  const login = useLogin();
  const router = useRouter();
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const onSubmit = async (data: FormData) => {
    setSubmitError(null);
    try {
      const result = await login.mutateAsync(data);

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
            { title: "Production Monitoring", description: "Track every batch in real-time", icon: <TrendIcon /> },
            { title: "Inventory Control", description: "Accurate stock at your fingertips", icon: <BoxIcon /> },
            { title: "Dispatch Tracking", description: "Seamless delivery management", icon: <TruckIcon /> },
            { title: "Billing and Ledger", description: "Complete financial control", icon: <LedgerIcon /> },
            { title: "Multi-Plant Access", description: "Manage single or multiple plants", icon: <FactoryIcon /> }
          ]}
          footer="Your data is secure and isolated with enterprise-grade controls."
          subtitle="Manage your factory operations with speed and confidence."
          title="Welcome back to BrickOps"
        />
      }
      right={
        <AuthCard>
          <AuthHeader subtitle="Enter your credentials to access your account." title="Login to your workspace" />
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
                <button className="text-slate-500" onClick={() => setShowPassword((s) => !s)} type="button">{showPassword ? "Hide" : "Show"}</button>
              </div>
              {errors.password ? <p className="mt-1 text-sm text-red-600">{errors.password.message}</p> : null}
            </label>

            <div className="flex items-center justify-between">
              <label className="flex items-center gap-2 text-base text-[#0F172A]">
                <input checked={rememberMe} className="h-4 w-4 accent-[#C2410C]" onChange={(e) => setRememberMe(e.target.checked)} type="checkbox" />
                Keep me logged in
              </label>
              <button className="text-base font-medium text-[#C2410C]" type="button">Forgot password?</button>
            </div>

            <ButtonLoader className="onboard-btn-primary mt-2 w-full" isLoading={login.isPending} loadingText="Logging in..." tone="light" type="submit">
              Login to BrickOps
            </ButtonLoader>

            <div className="flex items-center gap-4 py-2">
              <span className="h-px flex-1 bg-slate-200" />
              <span className="text-sm text-slate-500">OR</span>
              <span className="h-px flex-1 bg-slate-200" />
            </div>

            <button className="flex h-[56px] w-full items-center justify-center gap-2 rounded-xl border border-slate-300 text-xl font-semibold text-[#0F172A] transition hover:bg-slate-50" type="button">
              <GoogleIcon />
              Continue with Google
            </button>
          </form>
          <AuthFooter>
            <p className="text-center text-base text-slate-600">
              Don&apos;t have an account? <Link className="font-semibold text-[#C2410C]" href="/register">Create Account</Link>
            </p>
          </AuthFooter>
        </AuthCard>
      }
    />
  );
}

function SvgBase({ children }: { children: ReactNode }) {
  return <svg className="h-6 w-6 text-white" fill="none" viewBox="0 0 24 24">{children}</svg>;
}
function TrendIcon() { return <SvgBase><path d="M4 16l5-5 3 3 7-7M14 7h5v5" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" /></SvgBase>; }
function BoxIcon() { return <SvgBase><path d="M3 8 12 3l9 5-9 5-9-5Zm0 0v8l9 5 9-5V8" stroke="currentColor" strokeLinejoin="round" strokeWidth="1.8" /></SvgBase>; }
function TruckIcon() { return <SvgBase><path d="M3 7h11v8H3zM14 10h4l3 3v2h-7zM7 17h0M17 17h0" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" /></SvgBase>; }
function LedgerIcon() { return <SvgBase><path d="M5 4h14v16H5zM9 8h6M9 12h6M9 16h4" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" /></SvgBase>; }
function FactoryIcon() { return <SvgBase><path d="M3 20V9l5 3V9l5 3V6h8v14H3Z" stroke="currentColor" strokeLinejoin="round" strokeWidth="1.8" /></SvgBase>; }

function InputIconBase({ children }: { children: ReactNode }) {
  return <svg className="h-6 w-6 text-slate-500" fill="none" viewBox="0 0 24 24">{children}</svg>;
}
function MailIcon() { return <InputIconBase><rect height="14" rx="2" stroke="currentColor" strokeWidth="1.8" width="18" x="3" y="5" /><path d="m4 7 8 6 8-6" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" /></InputIconBase>; }
function LockIcon() { return <InputIconBase><rect height="10" rx="2" stroke="currentColor" strokeWidth="1.8" width="14" x="5" y="10" /><path d="M8 10V8a4 4 0 1 1 8 0v2" stroke="currentColor" strokeLinecap="round" strokeWidth="1.8" /></InputIconBase>; }
function GoogleIcon() { return <span className="text-2xl text-[#4285F4]">G</span>; }
