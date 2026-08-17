"use client";

import { ShieldCheck } from "lucide-react";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { platformLogin, platformVerifyMfa } from "@/modules/platform-admin/api";
import { usePlatformAdminStore } from "@/store/platform-admin.store";
import { getErrorMessage } from "@/utils/error";

export default function PlatformAdminLoginPage() {
  const router = useRouter();
  const setAuth = usePlatformAdminStore((state) => state.setAuth);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [challengeToken, setChallengeToken] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const finish = (data: { accessToken: string; refreshToken: string; sessionId: string; admin: any }) => {
    setAuth(data);
    router.replace("/platform-admin");
  };

  const submitLogin = async (event: FormEvent) => {
    event.preventDefault(); setPending(true); setError(null);
    try {
      const result = await platformLogin({ email, password });
      if (result.mfaRequired) { setChallengeToken(result.challengeToken ?? null); return; }
      if (!result.accessToken || !result.refreshToken || !result.sessionId || !result.admin) throw new Error("Invalid platform login response");
      finish({ accessToken: result.accessToken, refreshToken: result.refreshToken, sessionId: result.sessionId, admin: result.admin });
    } catch (err) { setError(getErrorMessage(err, "Unable to sign in to platform administration.")); }
    finally { setPending(false); }
  };

  const submitMfa = async (event: FormEvent) => {
    event.preventDefault(); if (!challengeToken) return; setPending(true); setError(null);
    try { finish(await platformVerifyMfa({ challengeToken, code })); }
    catch (err) { setError(getErrorMessage(err, "Invalid or expired MFA code.")); }
    finally { setPending(false); }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-950 px-4 py-10">
      <div className="w-full max-w-md rounded-3xl border border-slate-800 bg-white p-6 shadow-2xl sm:p-8">
        <div className="mb-7 flex items-center gap-3"><span className="rounded-2xl bg-orange-500 p-3 text-white"><ShieldCheck className="h-6 w-6" /></span><div><h1 className="text-2xl font-bold text-slate-950">BrickOps Control</h1><p className="text-sm text-slate-500">Protected platform administration</p></div></div>
        {error ? <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div> : null}
        {!challengeToken ? (
          <form onSubmit={submitLogin} className="space-y-4">
            <label className="block"><span className="mb-1.5 block text-sm font-semibold">Admin email</span><input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="h-12 w-full rounded-xl border border-slate-300 px-3 outline-none focus:border-orange-500" autoComplete="username" /></label>
            <label className="block"><span className="mb-1.5 block text-sm font-semibold">Password</span><input required minLength={12} type="password" value={password} onChange={(e) => setPassword(e.target.value)} className="h-12 w-full rounded-xl border border-slate-300 px-3 outline-none focus:border-orange-500" autoComplete="current-password" /></label>
            <button disabled={pending} className="h-12 w-full rounded-xl bg-slate-950 font-semibold text-white hover:bg-slate-800 disabled:opacity-60">{pending ? "Signing in..." : "Secure sign in"}</button>
          </form>
        ) : (
          <form onSubmit={submitMfa} className="space-y-4">
            <div className="rounded-xl bg-slate-50 p-4 text-sm text-slate-600">Enter the 6-digit code from the authenticator configured for this platform admin account.</div>
            <label className="block"><span className="mb-1.5 block text-sm font-semibold">Authenticator code</span><input required inputMode="numeric" pattern="[0-9]{6}" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} className="h-14 w-full rounded-xl border border-slate-300 px-3 text-center text-2xl tracking-[0.4em] outline-none focus:border-orange-500" autoComplete="one-time-code" /></label>
            <button disabled={pending || code.length !== 6} className="h-12 w-full rounded-xl bg-slate-950 font-semibold text-white disabled:opacity-60">{pending ? "Verifying..." : "Verify MFA"}</button>
            <button type="button" onClick={() => { setChallengeToken(null); setCode(""); }} className="w-full text-sm font-medium text-slate-500">Back to login</button>
          </form>
        )}
        <p className="mt-6 text-center text-xs leading-5 text-slate-400">This account is separate from tenant Owner/Manager accounts. Access is session-audited and platform scoped.</p>
      </div>
    </div>
  );
}
