"use client";

import { ChangeEvent, FormEvent, useCallback, useEffect, useState } from "react";
import { Building2, ImageIcon, Loader2, Save, Trash2, Upload } from "lucide-react";
import { useDashboardLayoutContext } from "@/components/dashboard/layout/DashboardAppLayout";
import {
  getTenantLogoBlob,
  getTenantProfile,
  removeTenantLogo,
  updateTenantProfile,
  uploadTenantLogo,
  type TenantProfile
} from "@/services/api/tenant-profile";

const MAX_LOGO_BYTES = 512 * 1024;
const ALLOWED_LOGO_TYPES = new Set(["image/png", "image/jpeg"]);

type FormState = {
  businessName: string;
  legalName: string;
  address: string;
  state: string;
  district: string;
  pincode: string;
  mobile: string;
  email: string;
  gstin: string;
  defaultTimezone: string;
  defaultLocale: string;
};

const emptyForm: FormState = {
  businessName: "",
  legalName: "",
  address: "",
  state: "",
  district: "",
  pincode: "",
  mobile: "",
  email: "",
  gstin: "",
  defaultTimezone: "Asia/Kolkata",
  defaultLocale: "en-IN"
};

function toForm(profile: TenantProfile): FormState {
  return {
    businessName: profile.businessName ?? "",
    legalName: profile.legalName ?? "",
    address: profile.address ?? "",
    state: profile.state ?? "",
    district: profile.district ?? "",
    pincode: profile.pincode ?? "",
    mobile: profile.mobile ?? "",
    email: profile.email ?? "",
    gstin: profile.gstin ?? "",
    defaultTimezone: profile.defaultTimezone,
    defaultLocale: profile.defaultLocale
  };
}

async function fileToBase64(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Unable to read the selected logo."));
    reader.onload = () => {
      const value = typeof reader.result === "string" ? reader.result : "";
      const comma = value.indexOf(",");
      if (comma < 0) {
        reject(new Error("Unable to read the selected logo."));
        return;
      }
      resolve(value.slice(comma + 1));
    };
    reader.readAsDataURL(file);
  });
}

export default function BusinessProfilePage() {
  const { roleName } = useDashboardLayoutContext();
  const isOwner = roleName === "Owner";
  const [profile, setProfile] = useState<TenantProfile | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [logoBusy, setLogoBusy] = useState(false);
  const [logoPreviewUrl, setLogoPreviewUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const loadLogo = useCallback(async (hasLogo: boolean) => {
    if (!hasLogo) {
      setLogoPreviewUrl((current) => {
        if (current) URL.revokeObjectURL(current);
        return null;
      });
      return;
    }

    try {
      const blob = await getTenantLogoBlob();
      const next = URL.createObjectURL(blob);
      setLogoPreviewUrl((current) => {
        if (current) URL.revokeObjectURL(current);
        return next;
      });
    } catch {
      setLogoPreviewUrl((current) => {
        if (current) URL.revokeObjectURL(current);
        return null;
      });
    }
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const next = await getTenantProfile();
      setProfile(next);
      setForm(toForm(next));
      await loadLogo(Boolean(next.logo?.available));
    } catch {
      setError("Unable to load the business profile.");
    } finally {
      setLoading(false);
    }
  }, [loadLogo]);

  useEffect(() => {
    void load();
    return () => {
      setLogoPreviewUrl((current) => {
        if (current) URL.revokeObjectURL(current);
        return null;
      });
    };
  }, [load]);

  const setField = (key: keyof FormState, value: string) => {
    setForm((current) => ({ ...current, [key]: value }));
    setSuccess(null);
  };

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!isOwner || saving) return;
    if (!form.businessName.trim()) {
      setError("Business name is required.");
      return;
    }

    setSaving(true);
    setError(null);
    setSuccess(null);
    try {
      const updated = await updateTenantProfile({
        businessName: form.businessName.trim(),
        legalName: form.legalName.trim() || null,
        address: form.address.trim() || null,
        state: form.state.trim() || null,
        district: form.district.trim() || null,
        pincode: form.pincode.trim() || null,
        mobile: form.mobile.trim() || null,
        email: form.email.trim() || null,
        gstin: form.gstin.trim() || null,
        defaultTimezone: form.defaultTimezone,
        defaultLocale: form.defaultLocale
      });
      setProfile(updated);
      setForm(toForm(updated));
      setSuccess("Business profile updated.");
    } catch {
      setError("Unable to update the business profile. Check the entered details and try again.");
    } finally {
      setSaving(false);
    }
  };

  const onLogoSelected = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || !isOwner || logoBusy) return;

    if (!ALLOWED_LOGO_TYPES.has(file.type)) {
      setError("Use a PNG or JPEG logo.");
      return;
    }
    if (file.size > MAX_LOGO_BYTES) {
      setError("Logo must be 512 KB or smaller.");
      return;
    }

    setLogoBusy(true);
    setError(null);
    setSuccess(null);
    try {
      const dataBase64 = await fileToBase64(file);
      await uploadTenantLogo({
        mimeType: file.type as "image/png" | "image/jpeg",
        dataBase64
      });
      const refreshed = await getTenantProfile();
      setProfile(refreshed);
      await loadLogo(true);
      setSuccess("Business logo updated.");
    } catch {
      setError("Unable to upload this logo. Use a valid PNG or JPEG image up to 512 KB.");
    } finally {
      setLogoBusy(false);
    }
  };

  const onRemoveLogo = async () => {
    if (!isOwner || logoBusy || !profile?.logo?.available) return;
    setLogoBusy(true);
    setError(null);
    setSuccess(null);
    try {
      await removeTenantLogo();
      const refreshed = await getTenantProfile();
      setProfile(refreshed);
      await loadLogo(false);
      setSuccess("Business logo removed.");
    } catch {
      setError("Unable to remove the business logo.");
    } finally {
      setLogoBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-[360px] items-center justify-center rounded-3xl border border-slate-200 bg-white">
        <div className="flex items-center gap-3 text-sm font-semibold text-slate-600">
          <Loader2 className="h-5 w-5 animate-spin" /> Loading business profile…
        </div>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="rounded-3xl border border-rose-200 bg-rose-50 p-6">
        <p className="font-semibold text-rose-900">Business profile could not be loaded.</p>
        <button type="button" onClick={() => void load()} className="mt-4 rounded-xl bg-slate-950 px-4 py-2 text-sm font-semibold text-white">
          Retry
        </button>
      </div>
    );
  }

  const uploadClassName = "inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 " + (logoBusy ? "pointer-events-none opacity-60" : "");

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      {!isOwner ? (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Only the account Owner can change business identity and branding. You can still review the current profile.
        </div>
      ) : null}

      {error ? <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800">{error}</div> : null}
      {success ? <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">{success}</div> : null}

      <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <Building2 className="h-5 w-5 text-[#C2410C]" />
              <h2 className="text-lg font-bold text-slate-950">Business identity</h2>
            </div>
            <p className="mt-1 text-sm text-slate-600">Tenant-wide identity used as the default for BrickOps. Plant-specific invoice settings remain separate.</p>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex h-20 w-20 items-center justify-center overflow-hidden rounded-2xl border border-slate-200 bg-slate-50">
              {logoPreviewUrl ? (
                <img src={logoPreviewUrl} alt="Business logo" className="h-full w-full object-contain p-2" />
              ) : (
                <ImageIcon className="h-8 w-8 text-slate-300" />
              )}
            </div>
            {isOwner ? (
              <div className="flex flex-col gap-2">
                <label className={uploadClassName}>
                  <Upload className="h-4 w-4" />
                  {profile.logo.available ? "Replace logo" : "Upload logo"}
                  <input className="hidden" type="file" accept="image/png,image/jpeg" onChange={onLogoSelected} disabled={logoBusy} />
                </label>
                {profile.logo.available ? (
                  <button type="button" onClick={() => void onRemoveLogo()} disabled={logoBusy} className="inline-flex items-center justify-center gap-2 rounded-xl border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-60">
                    <Trash2 className="h-4 w-4" /> Remove
                  </button>
                ) : null}
              </div>
            ) : null}
          </div>
        </div>
        <p className="mt-3 text-xs text-slate-500">PNG or JPEG · maximum 512 KB · 16–2048 px.</p>
      </section>

      <form onSubmit={onSubmit} className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="grid gap-5 md:grid-cols-2">
          <Field label="Business name" value={form.businessName} onChange={(value) => setField("businessName", value)} disabled={!isOwner} required />
          <Field label="Legal name" value={form.legalName} onChange={(value) => setField("legalName", value)} disabled={!isOwner} />
          <Field label="GSTIN" value={form.gstin} onChange={(value) => setField("gstin", value.toUpperCase())} disabled={!isOwner} maxLength={15} />
          <Field label="Mobile" value={form.mobile} onChange={(value) => setField("mobile", value)} disabled={!isOwner} inputMode="numeric" maxLength={10} />
          <Field label="Email" value={form.email} onChange={(value) => setField("email", value)} disabled={!isOwner} type="email" />
          <Field label="PIN code" value={form.pincode} onChange={(value) => setField("pincode", value)} disabled={!isOwner} inputMode="numeric" maxLength={6} />
          <Field label="State" value={form.state} onChange={(value) => setField("state", value)} disabled={!isOwner} />
          <Field label="District" value={form.district} onChange={(value) => setField("district", value)} disabled={!isOwner} />
          <div className="md:col-span-2">
            <Field label="Registered / business address" value={form.address} onChange={(value) => setField("address", value)} disabled={!isOwner} />
          </div>
          <label className="space-y-1.5">
            <span className="text-sm font-semibold text-slate-700">Timezone</span>
            <input value={form.defaultTimezone} onChange={(event) => setField("defaultTimezone", event.target.value)} disabled={!isOwner} className="min-h-11 w-full rounded-xl border border-slate-300 px-3 text-sm text-slate-900 outline-none focus:border-[#C2410C] focus:ring-2 focus:ring-orange-100 disabled:bg-slate-50 disabled:text-slate-500" />
            <span className="block text-xs text-slate-500">Use a valid IANA timezone, for example Asia/Kolkata.</span>
          </label>
          <label className="space-y-1.5">
            <span className="text-sm font-semibold text-slate-700">Default locale</span>
            <select value={form.defaultLocale} onChange={(event) => setField("defaultLocale", event.target.value)} disabled={!isOwner} className="min-h-11 w-full rounded-xl border border-slate-300 px-3 text-sm text-slate-900 outline-none focus:border-[#C2410C] focus:ring-2 focus:ring-orange-100 disabled:bg-slate-50 disabled:text-slate-500">
              <option value="en-IN">English (India)</option>
            </select>
          </label>
        </div>

        {isOwner ? (
          <div className="mt-6 flex justify-end">
            <button type="submit" disabled={saving} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-slate-950 px-5 text-sm font-bold text-white hover:bg-slate-800 disabled:opacity-60">
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              {saving ? "Saving…" : "Save profile"}
            </button>
          </div>
        ) : null}
      </form>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  disabled,
  required,
  type = "text",
  inputMode,
  maxLength
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  required?: boolean;
  type?: string;
  inputMode?: "text" | "numeric" | "email" | "tel" | "url" | "search" | "decimal" | "none";
  maxLength?: number;
}) {
  return (
    <label className="space-y-1.5">
      <span className="text-sm font-semibold text-slate-700">{label}{required ? " *" : ""}</span>
      <input
        type={type}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        disabled={disabled}
        required={required}
        inputMode={inputMode}
        maxLength={maxLength}
        className="min-h-11 w-full rounded-xl border border-slate-300 px-3 text-sm text-slate-900 outline-none focus:border-[#C2410C] focus:ring-2 focus:ring-orange-100 disabled:bg-slate-50 disabled:text-slate-500"
      />
    </label>
  );
}
