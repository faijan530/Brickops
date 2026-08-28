"use client";

import { FormEvent, useEffect, useState } from "react";
import { Globe2, Save } from "lucide-react";
import { getSaasPlanPublicFeatures, setSaasPlanPublicFeatures } from "@/modules/platform-admin/plan-public-features-api";
import { getErrorMessage } from "@/utils/error";

function normalizeFeatureLines(value: string) {
  const seen = new Set<string>();
  const features: string[] = [];
  for (const raw of value.split(/\r?\n/)) {
    const label = raw.trim();
    const key = label.toLocaleLowerCase("en-IN");
    if (!label || seen.has(key)) continue;
    seen.add(key);
    features.push(label);
  }
  return features;
}

export function PublicPlanFeatureEditor({ planId, editable = true }: { planId: string; editable?: boolean }) {
  const [text, setText] = useState("");
  const [reason, setReason] = useState("Updated public website feature list");
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    getSaasPlanPublicFeatures(planId)
      .then((result) => {
        if (active) setText(result.features.join("\n"));
      })
      .catch((err) => {
        if (active) setError(getErrorMessage(err, "Unable to load public website features."));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [planId]);

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (!editable) return;
    setPending(true);
    setError(null);
    setSuccess(null);
    try {
      const features = normalizeFeatureLines(text);
      const result = await setSaasPlanPublicFeatures(planId, features, reason.trim());
      setText(result.features.join("\n"));
      setSuccess("Public website feature list saved. The public pricing page will use only these configured items.");
    } catch (err) {
      setError(getErrorMessage(err, "Unable to save public website features."));
    } finally {
      setPending(false);
    }
  };

  const featureCount = normalizeFeatureLines(text).length;

  return (
    <form onSubmit={save} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 flex-none items-center justify-center rounded-xl bg-blue-50 text-blue-700"><Globe2 className="h-5 w-5" /></span>
        <div>
          <h2 className="font-semibold text-slate-900">Public website features</h2>
          <p className="mt-1 max-w-3xl text-xs leading-5 text-slate-500">These are customer-facing feature bullets for this subscription plan. Enter one feature per line in the exact order you want it shown on the public pricing page. They are separate from internal entitlement flags and BrickOps will not invent fallback features.</p>
        </div>
      </div>

      {error ? <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div> : null}
      {success ? <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">{success}</div> : null}

      {!editable ? (
        <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm leading-6 text-slate-600">
          This plan is currently read-only. Historical records remain visible, but public feature bullets cannot be changed unless the free plan is explicitly enabled in the backend.
        </div>
      ) : null}

      <label className="mt-5 block text-sm font-medium text-slate-800">
        Feature list <span className="font-normal text-slate-400">({featureCount}/12)</span>
        <textarea
          value={text}
          onChange={(event) => setText(event.target.value)}
          disabled={loading || pending || !editable}
          rows={8}
          placeholder={"Production, stock and sales\nCustomer/vendor accounts\nLabour and expenses"}
          className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-3 text-sm leading-6 disabled:bg-slate-100"
        />
      </label>
      <p className="mt-1 text-xs text-slate-500">Maximum 12 items, 120 characters each. Blank lines and duplicate labels are ignored.</p>

      <label className="mt-4 block text-sm font-medium text-slate-800">Audit reason
        <input required minLength={3} maxLength={500} value={reason} onChange={(event) => setReason(event.target.value)} disabled={loading || pending || !editable} className="mt-1 h-11 w-full rounded-xl border border-slate-300 px-3 disabled:bg-slate-100" />
      </label>

      <button disabled={loading || pending || !editable || featureCount > 12 || reason.trim().length < 3} className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-xl bg-blue-700 px-5 text-sm font-semibold text-white disabled:opacity-50">
        <Save className="h-4 w-4" />{pending ? "Saving..." : loading ? "Loading..." : editable ? "Save public features" : "Read only"}
      </button>
    </form>
  );
}
