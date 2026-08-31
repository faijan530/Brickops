"use client";

import { useEffect, useMemo, useState } from "react";
import { PageBackLink } from "@/components/dashboard/navigation/PageBackLink";
import { CardSkeleton } from "@/components/ui/loading";
import { GstSetupItem, GstTaxability } from "@/modules/sales/api";
import { useGstSetup, useUpdateGstItemProfile, useUpdateGstRegistration } from "@/modules/sales/gst-hooks";
import { useAuthStore } from "@/store/auth.store";

const GST_STATES = [
  ["01", "Jammu and Kashmir"], ["02", "Himachal Pradesh"], ["03", "Punjab"], ["04", "Chandigarh"],
  ["05", "Uttarakhand"], ["06", "Haryana"], ["07", "Delhi"], ["08", "Rajasthan"], ["09", "Uttar Pradesh"],
  ["10", "Bihar"], ["11", "Sikkim"], ["12", "Arunachal Pradesh"], ["13", "Nagaland"], ["14", "Manipur"],
  ["15", "Mizoram"], ["16", "Tripura"], ["17", "Meghalaya"], ["18", "Assam"], ["19", "West Bengal"],
  ["20", "Jharkhand"], ["21", "Odisha"], ["22", "Chhattisgarh"], ["23", "Madhya Pradesh"], ["24", "Gujarat"],
  ["26", "Dadra and Nagar Haveli and Daman and Diu"], ["27", "Maharashtra"], ["29", "Karnataka"], ["30", "Goa"],
  ["31", "Lakshadweep"], ["32", "Kerala"], ["33", "Tamil Nadu"], ["34", "Puducherry"],
  ["35", "Andaman and Nicobar Islands"], ["36", "Telangana"], ["37", "Andhra Pradesh"], ["38", "Ladakh"]
] as const;

const emptyRegistration = {
  gstRegistered: true,
  gstin: "",
  legalName: "",
  tradeName: "",
  address: "",
  stateCode: "27",
  defaultBrickHsnCode: "",
  defaultBrickGstRate: ""
};

export default function GstSettingsPage() {
  const activePlantId = useAuthStore((state) => state.activePlantId);
  const setup = useGstSetup(activePlantId || undefined);
  const updateRegistration = useUpdateGstRegistration();
  const [registration, setRegistration] = useState(emptyRegistration);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const row = setup.data?.registration;
    if (!row) return;
    setRegistration({
      gstRegistered: row.gstRegistered,
      gstin: row.gstin ?? "",
      legalName: row.legalName ?? "",
      tradeName: row.tradeName ?? "",
      address: row.address ?? "",
      stateCode: row.stateCode || "27",
      defaultBrickHsnCode: row.defaultBrickHsnCode ?? "",
      defaultBrickGstRate: row.defaultBrickGstRate ?? ""
    });
  }, [setup.data?.registration]);

  const readiness = setup.data?.readiness;
  const readinessTone = readiness?.gstBillingReady || readiness?.ready
    ? "border-emerald-200 bg-emerald-50 text-emerald-800"
    : "border-amber-200 bg-amber-50 text-amber-900";

  const saveRegistration = async () => {
    setMessage(null);
    setError(null);
    if (!activePlantId) return setError("Select an active plant first.");
    if (!registration.legalName.trim()) return setError("Legal business name is required.");
    if (registration.gstRegistered && !registration.gstin.trim()) return setError("GSTIN is required for a GST-registered plant.");
    try {
      await updateRegistration.mutateAsync({
        plantId: activePlantId,
        gstRegistered: registration.gstRegistered,
        gstin: registration.gstRegistered ? registration.gstin.trim().toUpperCase() : null,
        legalName: registration.legalName.trim(),
        tradeName: registration.tradeName.trim() || null,
        address: registration.address.trim() || null,
        stateCode: registration.stateCode,
        defaultBrickHsnCode: registration.defaultBrickHsnCode.trim() || null,
        defaultBrickGstRate: registration.defaultBrickGstRate.trim() ? Number(registration.defaultBrickGstRate) : null
      });
      setMessage("GST registration settings saved.");
    } catch (err: any) {
      setError(err?.userMessage ?? err?.message ?? "Unable to save GST registration settings.");
    }
  };

  if (!activePlantId) {
    return <div className="space-y-4"><PageBackLink href="/dashboard/sales" label="Back to Sales" /><div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">Select a plant before configuring GST.</div></div>;
  }

  if (setup.isLoading) {
    return <div className="space-y-4"><PageBackLink href="/dashboard/sales" label="Back to Sales" /><CardSkeleton /><CardSkeleton /></div>;
  }

  return (
    <div className="space-y-5 pb-12">
      <PageBackLink href="/dashboard/sales" label="Back to Sales" />
      <div>
        <h1 className="text-3xl font-semibold tracking-tight text-slate-900">GST & Tax Settings</h1>
        <p className="mt-1 text-sm text-slate-600">Configure the plant registration and item tax profiles used by server-authoritative GST billing.</p>
      </div>

      {setup.error ? <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">Unable to load GST settings. Check your access and try again.</div> : null}
      {error ? <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">{error}</div> : null}
      {message ? <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">{message}</div> : null}

      <section className={`rounded-2xl border p-4 ${readinessTone}`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider">GST Billing Readiness</div>
            <div className="mt-1 text-xl font-bold">{readiness?.gstBillingReady || readiness?.ready ? "Ready" : "Setup required"}</div>
          </div>
          <div className="grid grid-cols-2 gap-x-6 gap-y-1 text-sm sm:grid-cols-3">
            <span>Registration: <strong>{readiness?.registrationReady ? "Ready" : "Missing"}</strong></span>
            <span>Bricks: <strong>{readiness?.bricksReady ?? 0}/{readiness?.bricksTotal ?? 0}</strong></span>
            <span>Materials: <strong>{readiness?.materialsReady ?? 0}/{readiness?.materialsTotal ?? 0}</strong></span>
          </div>
        </div>
        {(readiness?.warnings?.length ?? 0) > 0 ? (
          <ul className="mt-3 list-disc space-y-1 pl-5 text-sm">
            {readiness!.warnings!.map((warning) => <li key={warning}>{warning}</li>)}
          </ul>
        ) : null}
      </section>

      <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Plant GST Registration</h2>
          <p className="text-sm text-slate-600">GST invoices are blocked until the registered plant GSTIN and state are valid.</p>
        </div>
        <label className="flex items-center gap-3 rounded-xl bg-slate-50 px-4 py-3 text-sm font-medium text-slate-800">
          <input type="checkbox" checked={registration.gstRegistered} onChange={(e) => setRegistration((p) => ({ ...p, gstRegistered: e.target.checked }))} />
          This plant is GST registered
        </label>
        <div className="grid gap-3 md:grid-cols-2">
          <Field label="Legal Business Name"><input value={registration.legalName} onChange={(e) => setRegistration((p) => ({ ...p, legalName: e.target.value }))} /></Field>
          <Field label="Trade Name (Optional)"><input value={registration.tradeName} onChange={(e) => setRegistration((p) => ({ ...p, tradeName: e.target.value }))} /></Field>
          <Field label="GSTIN"><input disabled={!registration.gstRegistered} maxLength={15} value={registration.gstin} onChange={(e) => setRegistration((p) => ({ ...p, gstin: e.target.value.toUpperCase() }))} placeholder="27ABCDE1234F1Z5" /></Field>
          <Field label="Registration State"><select value={registration.stateCode} onChange={(e) => setRegistration((p) => ({ ...p, stateCode: e.target.value }))}>{GST_STATES.map(([code, name]) => <option key={code} value={code}>{code} — {name}</option>)}</select></Field>
          <Field label="Registered Address"><textarea rows={3} value={registration.address} onChange={(e) => setRegistration((p) => ({ ...p, address: e.target.value }))} /></Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Default Brick HSN (Optional)"><input inputMode="numeric" maxLength={8} value={registration.defaultBrickHsnCode} onChange={(e) => setRegistration((p) => ({ ...p, defaultBrickHsnCode: e.target.value.replace(/\D/g, "") }))} /></Field>
            <Field label="Default Brick GST %"><input inputMode="decimal" value={registration.defaultBrickGstRate} onChange={(e) => setRegistration((p) => ({ ...p, defaultBrickGstRate: e.target.value }))} /></Field>
          </div>
        </div>
        <p className="text-xs text-slate-500">Do not choose a GST rate by guesswork. Configure HSN/taxability/rate from the classification applicable to the product and your tax advice. Sales users cannot override these values during billing.</p>
        <div className="flex justify-end"><button type="button" onClick={saveRegistration} disabled={updateRegistration.isPending} className="rounded-xl bg-[#C2410C] px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50">{updateRegistration.isPending ? "Saving…" : "Save Registration"}</button></div>
      </section>

      <TaxProfileSection title="Finished Brick Tax Profiles" itemType="FINISHED_GOOD" rows={setup.data?.bricks ?? []} />
      <TaxProfileSection title="Sellable Material Tax Profiles" itemType="MATERIAL" rows={setup.data?.materials ?? []} />
    </div>
  );
}

function TaxProfileSection({ title, itemType, rows }: { title: string; itemType: "FINISHED_GOOD" | "MATERIAL"; rows: GstSetupItem[] }) {
  return (
    <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div><h2 className="text-lg font-semibold text-slate-900">{title}</h2><p className="text-sm text-slate-600">Profiles are effective-dated. Updating a profile preserves historical invoice snapshots.</p></div>
      {rows.length === 0 ? <div className="rounded-xl bg-slate-50 p-4 text-sm text-slate-600">No applicable items found for this plant/tenant.</div> : null}
      <div className="space-y-3">{rows.map((row) => <TaxProfileRow key={`${itemType}-${row.id}`} itemType={itemType} row={row} />)}</div>
    </section>
  );
}

function TaxProfileRow({ itemType, row }: { itemType: "FINISHED_GOOD" | "MATERIAL"; row: GstSetupItem }) {
  const saveProfile = useUpdateGstItemProfile();
  const [hsnCode, setHsnCode] = useState(row.hsnCode ?? "");
  const [taxability, setTaxability] = useState<GstTaxability>(row.taxability ?? "TAXABLE");
  const [gstRate, setGstRate] = useState(row.gstRate ?? "");
  const [sourceNote, setSourceNote] = useState(row.sourceNote ?? "");
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setHsnCode(row.hsnCode ?? "");
    setTaxability(row.taxability ?? "TAXABLE");
    setGstRate(row.gstRate ?? "");
    setSourceNote(row.sourceNote ?? "");
  }, [row]);

  const taxOptions = useMemo(() => [
    ["TAXABLE", "Taxable"], ["EXEMPT", "Exempt"], ["NIL_RATED", "Nil-rated"], ["NON_GST", "Non-GST"]
  ] as const, []);

  const save = async () => {
    setStatus(null);
    setError(null);
    if (!/^\d{4,8}$/.test(hsnCode)) return setError("HSN must contain 4 to 8 digits.");
    const rate = taxability === "TAXABLE" ? Number(gstRate) : 0;
    if (taxability === "TAXABLE" && (!Number.isFinite(rate) || rate <= 0 || rate > 100)) return setError("Enter a valid GST rate greater than 0 and up to 100.");
    try {
      await saveProfile.mutateAsync({
        itemType,
        ...(itemType === "FINISHED_GOOD" ? { brickSizeId: row.id } : { materialId: row.id }),
        hsnCode,
        taxability,
        gstRate: rate,
        sourceNote: sourceNote.trim() || null
      });
      setStatus("Saved");
    } catch (err: any) {
      setError(err?.userMessage ?? err?.message ?? "Unable to save tax profile.");
    }
  };

  return (
    <div className={`rounded-xl border p-3 ${row.ready ? "border-emerald-100 bg-emerald-50/30" : "border-amber-200 bg-amber-50/40"}`}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2"><div><div className="font-semibold text-slate-900">{row.name}</div><div className="text-xs text-slate-500">{row.ready ? "Tax profile ready" : "Tax profile incomplete"}</div></div>{status ? <span className="text-xs font-semibold text-emerald-700">{status}</span> : null}</div>
      {error ? <div className="mb-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">{error}</div> : null}
      <div className="grid gap-3 md:grid-cols-[1fr_1fr_0.7fr_1.5fr_auto]">
        <Field label="HSN"><input inputMode="numeric" maxLength={8} value={hsnCode} onChange={(e) => setHsnCode(e.target.value.replace(/\D/g, ""))} /></Field>
        <Field label="Taxability"><select value={taxability} onChange={(e) => { const value = e.target.value as GstTaxability; setTaxability(value); if (value !== "TAXABLE") setGstRate("0"); }}>{taxOptions.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></Field>
        <Field label="GST %"><input inputMode="decimal" disabled={taxability !== "TAXABLE"} value={taxability === "TAXABLE" ? gstRate : "0"} onChange={(e) => setGstRate(e.target.value)} /></Field>
        <Field label="Source / Note"><input value={sourceNote} onChange={(e) => setSourceNote(e.target.value)} placeholder="e.g. classification reference" /></Field>
        <div className="flex items-end"><button type="button" onClick={save} disabled={saveProfile.isPending} className="min-h-11 rounded-xl border border-[#C2410C] px-4 text-sm font-semibold text-[#C2410C] disabled:opacity-50">{saveProfile.isPending ? "Saving…" : "Save"}</button></div>
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="space-y-1 text-sm"><span className="block font-medium text-slate-700">{label}</span>{children}</label>;
}
