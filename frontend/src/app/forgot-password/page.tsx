"use client";

import Link from "next/link";
import { FormEvent, ReactNode, useState } from "react";
import { requestPasswordRecovery, resetPasswordWithRecoveryCode } from "@/modules/auth/api";
import { getErrorMessage } from "@/utils/error";

const mobilePattern = /^[6-9]\d{9}$/;

type Mode = "request" | "reset";

export default function ForgotPasswordPage() {
  const [mode, setMode] = useState<Mode>("request");
  const [mobile, setMobile] = useState("");
  const [code, setCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [resetComplete, setResetComplete] = useState(false);

  const cleanMobile = (value: string) => setMobile(value.replace(/\D/g, "").slice(0, 10));

  const submitRequest = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setNotice(null);
    if (!mobilePattern.test(mobile)) {
      setError("Enter the 10-digit mobile number registered with BrickOps.");
      return;
    }
    setBusy(true);
    try {
      setNotice(await requestPasswordRecovery(mobile));
    } catch (cause) {
      setError(getErrorMessage(cause, "Unable to submit the recovery request. Please try again."));
    } finally {
      setBusy(false);
    }
  };

  const submitReset = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setNotice(null);
    if (!mobilePattern.test(mobile)) {
      setError("Enter the 10-digit mobile number registered with BrickOps.");
      return;
    }
    if (!code.trim()) {
      setError("Enter the recovery code provided by BrickOps support.");
      return;
    }
    if (newPassword.length < 8) {
      setError("New password must be at least 8 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("New password and confirmation do not match.");
      return;
    }
    setBusy(true);
    try {
      setNotice(await resetPasswordWithRecoveryCode({ mobile, code: code.trim(), newPassword }));
      setResetComplete(true);
      setCode("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (cause) {
      setError(getErrorMessage(cause, "The recovery code could not be used. Please check it or request a new code."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-8 sm:py-12">
      <div className="mx-auto w-full max-w-lg">
        <div className="mb-6 flex items-center justify-between">
          <Link href="/login" className="text-sm font-semibold text-slate-600 hover:text-[#E9500E]">← Back to login</Link>
          <img src="/logo_light_bg.png" alt="BrickOps" className="h-8 w-auto" />
        </div>

        <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-100 px-6 py-6 sm:px-8">
            <span className="inline-flex rounded-full bg-orange-50 px-3 py-1 text-xs font-bold uppercase tracking-wide text-orange-700">Secure account recovery</span>
            <h1 className="mt-3 text-2xl font-bold text-slate-950">Forgot your password?</h1>
            <p className="mt-2 text-sm leading-6 text-slate-600">BrickOps currently uses verified, admin-assisted recovery. Submit your registered mobile number; support verifies ownership before issuing a temporary recovery code.</p>
          </div>

          <div className="p-6 sm:p-8">
            {!resetComplete ? (
              <>
                <div className="mb-6 grid grid-cols-2 rounded-xl bg-slate-100 p-1">
                  <button type="button" onClick={() => { setMode("request"); setError(null); setNotice(null); }} className={`rounded-lg px-3 py-2.5 text-sm font-semibold ${mode === "request" ? "bg-white text-slate-950 shadow-sm" : "text-slate-500"}`}>Request recovery</button>
                  <button type="button" onClick={() => { setMode("reset"); setError(null); setNotice(null); }} className={`rounded-lg px-3 py-2.5 text-sm font-semibold ${mode === "reset" ? "bg-white text-slate-950 shadow-sm" : "text-slate-500"}`}>I have a code</button>
                </div>

                {notice ? <div className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm leading-6 text-emerald-800">{notice}</div> : null}
                {error ? <div className="mb-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm leading-6 text-red-700">{error}</div> : null}

                <form onSubmit={mode === "request" ? submitRequest : submitReset} className="space-y-5">
                  <Field label="Registered mobile number">
                    <input value={mobile} onChange={(event) => cleanMobile(event.target.value)} inputMode="numeric" autoComplete="tel" placeholder="9876543210" className="h-12 w-full rounded-xl border border-slate-300 px-3 text-base outline-none transition focus:border-[#E9500E] focus:ring-2 focus:ring-[#E9500E]/15" disabled={busy} />
                  </Field>

                  {mode === "reset" ? (
                    <>
                      <Field label="Recovery code">
                        <input value={code} onChange={(event) => setCode(event.target.value.toUpperCase())} autoCapitalize="characters" autoComplete="one-time-code" placeholder="ABCD-2345" className="h-12 w-full rounded-xl border border-slate-300 px-3 font-mono text-base uppercase tracking-wider outline-none transition focus:border-[#E9500E] focus:ring-2 focus:ring-[#E9500E]/15" disabled={busy} />
                      </Field>
                      <Field label="New password">
                        <input value={newPassword} onChange={(event) => setNewPassword(event.target.value)} type="password" autoComplete="new-password" placeholder="Minimum 8 characters" className="h-12 w-full rounded-xl border border-slate-300 px-3 text-base outline-none transition focus:border-[#E9500E] focus:ring-2 focus:ring-[#E9500E]/15" disabled={busy} />
                      </Field>
                      <Field label="Confirm new password">
                        <input value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} type="password" autoComplete="new-password" placeholder="Re-enter new password" className="h-12 w-full rounded-xl border border-slate-300 px-3 text-base outline-none transition focus:border-[#E9500E] focus:ring-2 focus:ring-[#E9500E]/15" disabled={busy} />
                      </Field>
                    </>
                  ) : (
                    <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-900">
                      For your security, BrickOps does not reveal whether a mobile number exists. Support will verify the requester before sharing any recovery code.
                    </div>
                  )}

                  <button disabled={busy} className="flex h-12 w-full items-center justify-center rounded-xl bg-[#E9500E] px-5 text-sm font-bold text-white transition hover:bg-[#D44407] disabled:cursor-not-allowed disabled:opacity-60">
                    {busy ? "Please wait..." : mode === "request" ? "Submit recovery request" : "Reset password"}
                  </button>
                </form>

                {mode === "request" && notice ? (
                  <button type="button" onClick={() => { setMode("reset"); setError(null); }} className="mt-4 w-full text-center text-sm font-semibold text-[#E9500E] hover:underline">Already received a recovery code? Continue to reset password</button>
                ) : null}
              </>
            ) : (
              <div className="py-4 text-center">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-2xl text-emerald-700">✓</div>
                <h2 className="mt-4 text-xl font-bold text-slate-950">Password reset complete</h2>
                <p className="mt-2 text-sm leading-6 text-slate-600">{notice ?? "Your password has been reset. All previous BrickOps sessions were signed out for security."}</p>
                <Link href="/login" className="mt-6 inline-flex h-12 items-center justify-center rounded-xl bg-slate-950 px-6 text-sm font-bold text-white hover:bg-slate-800">Back to login</Link>
              </div>
            )}
          </div>
        </section>

        <p className="mt-5 text-center text-xs leading-5 text-slate-500">Never share your password. A BrickOps administrator should only ask for information needed to verify account ownership and will never need your existing password.</p>
      </div>
    </main>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="block"><span className="mb-2 block text-sm font-semibold text-slate-800">{label}</span>{children}</label>;
}
