"use client";

import { FormEvent, useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { AuthGuard } from "@/components/auth/auth-guard";
import { DashboardShell } from "@/components/dashboard/layout";
import { EmptyState } from "@/components/dashboard/widgets/EmptyState";
import { ErrorState, RetryState } from "@/components/feedback";
import { PageSkeleton } from "@/components/ui/loading";
import { useLogout, useOnboardingStatus, usePlants } from "@/modules/auth/hooks";
import {
  useBricks,
  useCreateBrick,
  useCreateExpenseCategory,
  useCreateMaterial,
  useCreateUnit,
  useDeleteBrick,
  useDeleteExpenseCategory,
  useDeleteMaterial,
  useDeleteUnit,
  useExpenseCategories,
  useMaterials,
  useMasterSyncVersion,
  useSyncMasters,
  useUnits
} from "@/modules/master-data/hooks";
import { useAuthStore } from "@/store/auth.store";
import { getErrorMessage } from "@/utils/error";

type Section = "bricks" | "materials" | "units" | "expenses" | "roles" | "preferences";
const sections: Array<{ key: Section; label: string; description: string }> = [
  { key: "bricks", label: "Brick Sizes", description: "Manage available production brick dimensions." },
  { key: "materials", label: "Materials", description: "Manage raw materials and consumables used in production." },
  { key: "units", label: "Units", description: "Define unit standards used across modules." },
  { key: "expenses", label: "Expense Categories", description: "Define expense heads for accounting and reporting." },
  { key: "roles", label: "Roles", description: "Prepare role-based access controls for your team." },
  { key: "preferences", label: "Preferences", description: "Set system-level defaults and operating preferences." }
];

function parseSection(value: string | null): Section {
  if (value && sections.some((s) => s.key === value)) return value as Section;
  return "bricks";
}

export default function MastersPage() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const section = parseSection(searchParams.get("section"));

  const { data: plants, isLoading: plantsLoading } = usePlants();
  const { isLoading: onboardingLoading } = useOnboardingStatus();
  const logout = useLogout();
  const user = useAuthStore((s) => s.user);
  const activePlantId = useAuthStore((s) => s.activePlantId);
  const setActivePlantId = useAuthStore((s) => s.setActivePlantId);
  const activePlant = useMemo(() => {
    if (!plants?.length) return null;
    return plants.find((plant) => plant.id === activePlantId) ?? plants.find((plant) => plant.isDefault) ?? plants[0];
  }, [plants, activePlantId]);

  const version = useMasterSyncVersion();
  const syncMutation = useSyncMasters();
  const [syncError, setSyncError] = useState<string | null>(null);

  if (plantsLoading || onboardingLoading || !user) {
    return <PageSkeleton title="Loading configuration workspace" />;
  }

  return (
    <AuthGuard>
      <DashboardShell
        title="Configuration & Masters"
        subtitle="Manage foundational system settings and operational defaults."
        plants={plants ?? []}
        activePlant={activePlant}
        onSetActivePlant={setActivePlantId}
        userName={user.fullName}
        roleName={user.role?.name ?? "Owner"}
        onLogout={() => logout.mutate()}
        logoutPending={logout.isPending}
      >
        <div className="grid gap-4 xl:grid-cols-[280px_1fr]">
          <aside className="rounded-2xl border border-slate-200 bg-white p-4">
            <h2 className="text-lg font-semibold text-[#0F172A]">Configuration</h2>
            <p className="mt-1 text-sm text-slate-600">Choose a module to configure.</p>
            <div className="mt-4 space-y-1">
              {sections.map((item) => (
                <button
                  key={item.key}
                  className={`w-full rounded-xl px-3 py-2 text-left text-sm transition ${
                    section === item.key ? "bg-orange-50 font-semibold text-[#C2410C]" : "text-slate-700 hover:bg-slate-50"
                  }`}
                  onClick={() => router.push(`${pathname}?section=${item.key}`)}
                  type="button"
                >
                  {item.label}
                </button>
              ))}
            </div>
            <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3">
              <p className="text-xs text-slate-600">Sync version</p>
              <p className="truncate text-sm font-medium text-slate-800">{version.data?.version ?? "not synced"}</p>
              <button
                className="mt-2 w-full rounded-lg border border-slate-300 px-2 py-1.5 text-sm"
                onClick={() => {
                  setSyncError(null);
                  syncMutation.mutate(undefined, {
                    onError: (error) => setSyncError(getErrorMessage(error, "Unable to sync cache right now."))
                  });
                }}
                disabled={syncMutation.isPending}
              >
                {syncMutation.isPending ? "Syncing..." : "Sync Offline Cache"}
              </button>
              {syncError ? <p className="mt-2 text-xs text-red-600">{syncError}</p> : null}
            </div>
          </aside>

          <section className="rounded-2xl border border-slate-200 bg-white p-4">
            <SectionContent section={section} />
          </section>
        </div>
      </DashboardShell>
    </AuthGuard>
  );
}

function SectionContent({ section }: { section: Section }) {
  const meta = sections.find((s) => s.key === section)!;
  const [search, setSearch] = useState("");

  if (section === "bricks") return <BricksPanel title={meta.label} description={meta.description} search={search} setSearch={setSearch} />;
  if (section === "materials") return <MaterialsPanel title={meta.label} description={meta.description} search={search} setSearch={setSearch} />;
  if (section === "units") return <UnitsPanel title={meta.label} description={meta.description} search={search} setSearch={setSearch} />;
  if (section === "expenses") return <ExpensePanel title={meta.label} description={meta.description} search={search} setSearch={setSearch} />;

  return (
    <>
      <HeaderBlock title={meta.label} description={meta.description} search={search} setSearch={setSearch} />
      <EmptyState
        title={`No ${meta.label.toLowerCase()} configured yet`}
        description="This area is prepared for the next module rollout. Existing flows are unaffected."
      />
    </>
  );
}

function HeaderBlock({
  title,
  description,
  search,
  setSearch
}: { title: string; description: string; search: string; setSearch: (v: string) => void }) {
  return (
    <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h3 className="text-2xl font-semibold text-[#0F172A]">{title}</h3>
        <p className="text-sm text-slate-600">{description}</p>
      </div>
      <input className="max-w-xs" placeholder="Search..." value={search} onChange={(e) => setSearch(e.target.value)} />
    </div>
  );
}

function BricksPanel({ title, description, search, setSearch }: { title: string; description: string; search: string; setSearch: (v: string) => void }) {
  const { data, error, refetch } = useBricks();
  const create = useCreateBrick();
  const remove = useDeleteBrick();
  const [form, setForm] = useState({ name: "", sizeLabel: "", description: "" });
  const [formError, setFormError] = useState<string | null>(null);
  const filtered = useMemo(() => (data ?? []).filter((row) => `${row.name} ${row.sizeLabel}`.toLowerCase().includes(search.toLowerCase())), [data, search]);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    try {
      await create.mutateAsync({ name: form.name, sizeLabel: form.sizeLabel, description: form.description || undefined });
      setForm({ name: "", sizeLabel: "", description: "" });
    } catch (submitError) {
      setFormError(getErrorMessage(submitError, "Unable to add brick size."));
    }
  };
  if (error) return <RetryState message={getErrorMessage(error, "Unable to load brick sizes.")} onRetry={() => void refetch()} />;

  return (
    <>
      <HeaderBlock title={title} description={description} search={search} setSearch={setSearch} />
      {formError ? <div className="mb-4"><ErrorState message={formError} /></div> : null}
      <form className="mb-4 grid gap-2 md:grid-cols-4" onSubmit={submit}>
        <input placeholder="Name" required value={form.name} onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))} />
        <input placeholder="Size Label" required value={form.sizeLabel} onChange={(e) => setForm((p) => ({ ...p, sizeLabel: e.target.value }))} />
        <input placeholder="Description" value={form.description} onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))} />
        <button className="onboard-btn-primary" disabled={create.isPending} type="submit">{create.isPending ? "Adding..." : "Add Brick Size"}</button>
      </form>
      <SimpleTable rows={filtered.map((row) => ({
        key: row.id,
        cells: [row.name, row.sizeLabel, row.description ?? "-", row.status],
        onDelete: () => remove.mutate(row.id)
      }))} columns={["Name", "Size Label", "Description", "Status"]} emptyTitle="No brick sizes added yet" />
    </>
  );
}

function UnitsPanel({ title, description, search, setSearch }: { title: string; description: string; search: string; setSearch: (v: string) => void }) {
  const { data, error, refetch } = useUnits();
  const create = useCreateUnit();
  const remove = useDeleteUnit();
  const [form, setForm] = useState({ name: "", code: "" });
  const [formError, setFormError] = useState<string | null>(null);
  const filtered = useMemo(() => (data ?? []).filter((row) => `${row.name} ${row.code}`.toLowerCase().includes(search.toLowerCase())), [data, search]);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    try {
      await create.mutateAsync({ name: form.name, code: form.code.toUpperCase() });
      setForm({ name: "", code: "" });
    } catch (submitError) {
      setFormError(getErrorMessage(submitError, "Unable to add unit."));
    }
  };
  if (error) return <RetryState message={getErrorMessage(error, "Unable to load units.")} onRetry={() => void refetch()} />;
  return (
    <>
      <HeaderBlock title={title} description={description} search={search} setSearch={setSearch} />
      {formError ? <div className="mb-4"><ErrorState message={formError} /></div> : null}
      <form className="mb-4 grid gap-2 md:grid-cols-3" onSubmit={submit}>
        <input placeholder="Unit Name" required value={form.name} onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))} />
        <input placeholder="Code" required value={form.code} onChange={(e) => setForm((p) => ({ ...p, code: e.target.value }))} />
        <button className="onboard-btn-primary" disabled={create.isPending} type="submit">{create.isPending ? "Adding..." : "Add Unit"}</button>
      </form>
      <SimpleTable rows={filtered.map((row) => ({ key: row.id, cells: [row.name, row.code, row.status], onDelete: () => remove.mutate(row.id) }))} columns={["Name", "Code", "Status"]} emptyTitle="No units added yet" />
    </>
  );
}

function MaterialsPanel({ title, description, search, setSearch }: { title: string; description: string; search: string; setSearch: (v: string) => void }) {
  const { data, error, refetch } = useMaterials();
  const units = useUnits();
  const create = useCreateMaterial();
  const remove = useDeleteMaterial();
  const [form, setForm] = useState({ name: "", unitId: "", description: "" });
  const [formError, setFormError] = useState<string | null>(null);
  const filtered = useMemo(() => (data ?? []).filter((row) => `${row.name} ${row.unit?.name ?? ""}`.toLowerCase().includes(search.toLowerCase())), [data, search]);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    try {
      await create.mutateAsync({ name: form.name, unitId: form.unitId, description: form.description || undefined });
      setForm({ name: "", unitId: "", description: "" });
    } catch (submitError) {
      setFormError(getErrorMessage(submitError, "Unable to add material."));
    }
  };
  if (error) return <RetryState message={getErrorMessage(error, "Unable to load materials.")} onRetry={() => void refetch()} />;
  return (
    <>
      <HeaderBlock title={title} description={description} search={search} setSearch={setSearch} />
      {formError ? <div className="mb-4"><ErrorState message={formError} /></div> : null}
      <form className="mb-4 grid gap-2 md:grid-cols-4" onSubmit={submit}>
        <input placeholder="Material Name" required value={form.name} onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))} />
        <select required value={form.unitId} onChange={(e) => setForm((p) => ({ ...p, unitId: e.target.value }))}>
          <option value="">Select Unit</option>
          {units.data?.map((unit) => <option value={unit.id} key={unit.id}>{unit.name} ({unit.code})</option>)}
        </select>
        <input placeholder="Description" value={form.description} onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))} />
        <button className="onboard-btn-primary" disabled={create.isPending} type="submit">{create.isPending ? "Adding..." : "Add Material"}</button>
      </form>
      <SimpleTable rows={filtered.map((row) => ({ key: row.id, cells: [row.name, row.unit?.code ?? "-", row.description ?? "-", row.status], onDelete: () => remove.mutate(row.id) }))} columns={["Material", "Unit", "Description", "Status"]} emptyTitle="No materials added yet" />
    </>
  );
}

function ExpensePanel({ title, description, search, setSearch }: { title: string; description: string; search: string; setSearch: (v: string) => void }) {
  const { data, error, refetch } = useExpenseCategories();
  const create = useCreateExpenseCategory();
  const remove = useDeleteExpenseCategory();
  const [form, setForm] = useState({ name: "", description: "" });
  const [formError, setFormError] = useState<string | null>(null);
  const filtered = useMemo(() => (data ?? []).filter((row) => row.name.toLowerCase().includes(search.toLowerCase())), [data, search]);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    try {
      await create.mutateAsync({ name: form.name, description: form.description || undefined });
      setForm({ name: "", description: "" });
    } catch (submitError) {
      setFormError(getErrorMessage(submitError, "Unable to add expense category."));
    }
  };
  if (error) return <RetryState message={getErrorMessage(error, "Unable to load expense categories.")} onRetry={() => void refetch()} />;
  return (
    <>
      <HeaderBlock title={title} description={description} search={search} setSearch={setSearch} />
      {formError ? <div className="mb-4"><ErrorState message={formError} /></div> : null}
      <form className="mb-4 grid gap-2 md:grid-cols-3" onSubmit={submit}>
        <input placeholder="Expense Category" required value={form.name} onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))} />
        <input placeholder="Description" value={form.description} onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))} />
        <button className="onboard-btn-primary" disabled={create.isPending} type="submit">{create.isPending ? "Adding..." : "Add Category"}</button>
      </form>
      <SimpleTable rows={filtered.map((row) => ({ key: row.id, cells: [row.name, row.description ?? "-", row.status], onDelete: () => remove.mutate(row.id) }))} columns={["Category", "Description", "Status"]} emptyTitle="No expense categories added yet" />
    </>
  );
}

function SimpleTable({
  columns,
  rows,
  emptyTitle
}: {
  columns: string[];
  rows: Array<{ key: string; cells: string[]; onDelete: () => void }>;
  emptyTitle: string;
}) {
  const gridColumns = `${`repeat(${columns.length},minmax(0,1fr))`} auto`;
  if (!rows.length) {
    return <EmptyState title={emptyTitle} description="This configuration helps production, inventory and billing workflows." />;
  }
  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200">
      <div className="grid gap-2 border-b border-slate-200 bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-700" style={{ gridTemplateColumns: gridColumns }}>
        {columns.map((column) => <span key={column}>{column}</span>)}
        <span>Actions</span>
      </div>
      {rows.map((row) => (
        <div key={row.key} className="grid gap-2 border-b border-slate-100 px-4 py-3 text-sm" style={{ gridTemplateColumns: gridColumns }}>
          {row.cells.map((cell, i) => <span key={`${row.key}-${i}`}>{cell}</span>)}
          <button className="rounded-lg border border-slate-300 px-2 py-1 text-xs" onClick={row.onDelete}>Disable</button>
        </div>
      ))}
    </div>
  );
}
