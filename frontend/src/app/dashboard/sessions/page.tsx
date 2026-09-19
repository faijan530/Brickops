"use client";

import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Laptop, RefreshCw, ShieldCheck, Smartphone } from "lucide-react";
import { listOwnSessions, revokeOtherSessions, revokeOwnSession, type OwnSession } from "@/modules/auth/api";

export default function SessionsPage() {
  const queryClient = useQueryClient();
  const [feedback, setFeedback] = useState<string | null>(null);

  const query = useQuery({
    queryKey: ["auth", "sessions"],
    queryFn: listOwnSessions
  });

  const revokeOne = useMutation({
    mutationFn: revokeOwnSession,
    onSuccess: async () => {
      setFeedback("Session signed out successfully.");
      await queryClient.invalidateQueries({ queryKey: ["auth", "sessions"] });
    },
    onError: () => setFeedback("Unable to sign out that session.")
  });

  const revokeOthers = useMutation({
    mutationFn: revokeOtherSessions,
    onSuccess: async (result) => {
      setFeedback(
        result.revokedCount > 0
          ? `${result.revokedCount} other session${result.revokedCount === 1 ? "" : "s"} signed out.`
          : "No other active sessions were found."
      );
      await queryClient.invalidateQueries({ queryKey: ["auth", "sessions"] });
    },
    onError: () => setFeedback("Unable to sign out other sessions.")
  });

  const sessions = useMemo(() => query.data ?? [], [query.data]);
  const otherActiveCount = sessions.filter((session) => session.status === "ACTIVE" && !session.currentSession).length;
  const busy = revokeOne.isPending || revokeOthers.isPending;

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <section className="rounded-3xl border border-emerald-200 bg-emerald-50 p-5">
        <div className="flex items-start gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white text-emerald-700">
            <ShieldCheck className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <h2 className="text-lg font-bold text-emerald-950">Your active sessions</h2>
            <p className="mt-1 text-sm leading-6 text-emerald-900/80">
              Review signed-in devices and revoke access you no longer need. Revocation takes effect on the server session.
            </p>
          </div>
        </div>
      </section>

      {feedback ? (
        <div className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-700">
          <CheckCircle2 className="h-4 w-4 text-emerald-700" /> {feedback}
        </div>
      ) : null}

      <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="text-base font-bold text-slate-950">Sessions & devices</h3>
            <p className="mt-1 text-sm text-slate-600">Your current session is marked below.</p>
          </div>
          {otherActiveCount > 0 ? (
            <button
              type="button"
              onClick={() => revokeOthers.mutate()}
              disabled={busy}
              className="inline-flex min-h-10 items-center justify-center rounded-xl bg-slate-950 px-4 text-sm font-semibold text-white disabled:opacity-60"
            >
              Sign out all other devices
            </button>
          ) : null}
        </div>

        {query.isLoading ? (
          <div className="mt-5 flex min-h-28 items-center justify-center gap-2 rounded-2xl bg-slate-50 text-sm text-slate-600">
            <RefreshCw className="h-4 w-4 animate-spin" /> Loading sessions…
          </div>
        ) : null}

        {query.isError ? (
          <div className="mt-5 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
            Sessions could not be loaded.
            <button type="button" onClick={() => void query.refetch()} className="ml-2 font-semibold underline">Retry</button>
          </div>
        ) : null}

        <div className="mt-5 space-y-3">
          {sessions.map((session) => (
            <SessionCard
              key={session.id}
              session={session}
              disabled={busy}
              onRevoke={() => revokeOne.mutate(session.id)}
            />
          ))}
          {!query.isLoading && !query.isError && sessions.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 text-center text-sm text-slate-600">
              No sessions found.
            </div>
          ) : null}
        </div>
      </section>
    </div>
  );
}

function SessionCard({
  session,
  disabled,
  onRevoke
}: {
  session: OwnSession;
  disabled: boolean;
  onRevoke: () => void;
}) {
  const device = session.deviceSummary || "Unknown device";
  const MobileIcon = /android|iphone|ipad/i.test(device) ? Smartphone : Laptop;
  const active = session.status === "ACTIVE";

  return (
    <article className={`rounded-2xl border p-4 ${session.currentSession ? "border-emerald-200 bg-emerald-50/60" : "border-slate-200 bg-white"}`}>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 gap-3">
          <span className={`flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl ${session.currentSession ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-600"}`}>
            <MobileIcon className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <p className="font-semibold text-slate-950">{device}</p>
              {session.currentSession ? <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-800">Current session</span> : null}
            </div>
            <p className="mt-1 text-xs text-slate-500">
              {session.activePlant?.name ? `Plant: ${session.activePlant.name} · ` : ""}
              {active ? "Active" : session.status}
            </p>
            <p className="mt-1 text-xs text-slate-500">Last updated {formatDate(session.updatedAt)}</p>
          </div>
        </div>

        {!session.currentSession && active ? (
          <button
            type="button"
            onClick={onRevoke}
            disabled={disabled}
            className="inline-flex min-h-10 items-center justify-center rounded-xl border border-rose-200 bg-rose-50 px-3 text-xs font-semibold text-rose-700 disabled:opacity-60"
          >
            Sign out device
          </button>
        ) : null}
      </div>
    </article>
  );
}

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "recently";
  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  });
}
