"use client";

import { FormEvent, useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { EmptyState } from "@/components/dashboard/widgets/EmptyState";
import { ErrorState, RetryState } from "@/components/feedback";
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
  useUnits,
  useUpdateBrick,
  useUpdateExpenseCategory,
  useUpdateMaterial,
  useUpdateUnit
} from "@/modules/master-data/hooks";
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

  const version = useMasterSyncVersion();
  const syncMutation = useSyncMasters();
  const [syncError, setSyncError] = useState<string | null>(null);

  return (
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
  const update = useUpdateBrick();
  const [form, setForm] = useState({ id: "", name: "", sizeLabel: "", description: "" });
  const [isEditing, setIsEditing] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const filtered = useMemo(() => (data ?? []).filter((row) => `${row.name} ${row.sizeLabel}`.toLowerCase().includes(search.toLowerCase())), [data, search]);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    try {
      if (isEditing) {
        await update.mutateAsync({ id: form.id, payload: { name: form.name, sizeLabel: form.sizeLabel, description: form.description || undefined } });
        setIsEditing(false);
      } else {
        await create.mutateAsync({ name: form.name, sizeLabel: form.sizeLabel, description: form.description || undefined });
      }
      setForm({ id: "", name: "", sizeLabel: "", description: "" });
    } catch (submitError) {
      setFormError(getErrorMessage(submitError, isEditing ? "Unable to update brick size." : "Unable to add brick size."));
    }
  };
  if (error) return <RetryState message={getErrorMessage(error, "Unable to load brick sizes.")} onRetry={() => void refetch()} />;

  return (
    <>
      <HeaderBlock title={title} description={description} search={search} setSearch={setSearch} />
      {formError ? <div className="mb-4"><ErrorState message={formError} /></div> : null}
      <form className="mb-4 grid gap-2 md:grid-cols-5" onSubmit={submit}>
        <input placeholder="Name" required value={form.name} onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))} />
        <input placeholder="Size Label" required value={form.sizeLabel} onChange={(e) => setForm((p) => ({ ...p, sizeLabel: e.target.value }))} />
        <input placeholder="Description" value={form.description} onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))} />
        <div className="md:col-span-2 flex gap-2">
          <button className="onboard-btn-primary flex-1" disabled={create.isPending || update.isPending} type="submit">{create.isPending || update.isPending ? "Saving..." : isEditing ? "Update Size" : "Add Brick Size"}</button>
          {isEditing && (
            <button className="rounded-xl border border-slate-300 px-3 flex-1 text-sm font-semibold text-slate-700" type="button" onClick={() => { setIsEditing(false); setForm({ id: "", name: "", sizeLabel: "", description: "" }); setFormError(null); }}>Cancel</button>
          )}
        </div>
      </form>
      <SimpleTable rows={filtered.map((row) => ({
        key: row.id,
        cells: [row.name, row.sizeLabel, row.description ?? "-", row.status],
        onDelete: () => remove.mutate(row.id),
        onEdit: () => { setIsEditing(true); setForm({ id: row.id, name: row.name, sizeLabel: row.sizeLabel, description: row.description ?? "" }); setFormError(null); }
      }))} columns={["Name", "Size Label", "Description", "Status"]} emptyTitle="No brick sizes added yet" />
    </>
  );
}

function UnitsPanel({ title, description, search, setSearch }: { title: string; description: string; search: string; setSearch: (v: string) => void }) {
  const { data, error, refetch } = useUnits();
  const create = useCreateUnit();
  const remove = useDeleteUnit();
  const update = useUpdateUnit();
  const [form, setForm] = useState({ id: "", name: "", code: "" });
  const [isEditing, setIsEditing] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const filtered = useMemo(() => (data ?? []).filter((row) => `${row.name} ${row.code}`.toLowerCase().includes(search.toLowerCase())), [data, search]);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    try {
      if (isEditing) {
        await update.mutateAsync({ id: form.id, payload: { name: form.name, code: form.code.toUpperCase() } });
        setIsEditing(false);
      } else {
        await create.mutateAsync({ name: form.name, code: form.code.toUpperCase() });
      }
      setForm({ id: "", name: "", code: "" });
    } catch (submitError) {
      setFormError(getErrorMessage(submitError, isEditing ? "Unable to update unit." : "Unable to add unit."));
    }
  };
  if (error) return <RetryState message={getErrorMessage(error, "Unable to load units.")} onRetry={() => void refetch()} />;
  return (
    <>
      <HeaderBlock title={title} description={description} search={search} setSearch={setSearch} />
      {formError ? <div className="mb-4"><ErrorState message={formError} /></div> : null}
      <form className="mb-4 grid gap-2 md:grid-cols-4" onSubmit={submit}>
        <input placeholder="Unit Name" required value={form.name} onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))} />
        <input placeholder="Code" required value={form.code} onChange={(e) => setForm((p) => ({ ...p, code: e.target.value }))} />
        <div className="md:col-span-2 flex gap-2">
          <button className="onboard-btn-primary flex-1" disabled={create.isPending || update.isPending} type="submit">{create.isPending || update.isPending ? "Saving..." : isEditing ? "Update Unit" : "Add Unit"}</button>
          {isEditing && (
            <button className="rounded-xl border border-slate-300 px-3 flex-1 text-sm font-semibold text-slate-700" type="button" onClick={() => { setIsEditing(false); setForm({ id: "", name: "", code: "" }); setFormError(null); }}>Cancel</button>
          )}
        </div>
      </form>
      <SimpleTable rows={filtered.map((row) => ({ key: row.id, cells: [row.name, row.code, row.status], onDelete: () => remove.mutate(row.id), onEdit: () => { setIsEditing(true); setForm({ id: row.id, name: row.name, code: row.code }); setFormError(null); } }))} columns={["Name", "Code", "Status"]} emptyTitle="No units added yet" />
    </>
  );
}

function MaterialsPanel({ title, description, search, setSearch }: { title: string; description: string; search: string; setSearch: (v: string) => void }) {
  const { data, error, refetch } = useMaterials();
  const units = useUnits();
  const create = useCreateMaterial();
  const remove = useDeleteMaterial();
  const update = useUpdateMaterial();
  const [form, setForm] = useState({ id: "", name: "", unitId: "", description: "" });
  const [isEditing, setIsEditing] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const filtered = useMemo(() => (data ?? []).filter((row) => `${row.name} ${row.unit?.name ?? ""}`.toLowerCase().includes(search.toLowerCase())), [data, search]);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    try {
      if (isEditing) {
        await update.mutateAsync({ id: form.id, payload: { name: form.name, unitId: form.unitId, description: form.description || undefined } });
        setIsEditing(false);
      } else {
        await create.mutateAsync({ name: form.name, unitId: form.unitId, description: form.description || undefined });
      }
      setForm({ id: "", name: "", unitId: "", description: "" });
    } catch (submitError) {
      setFormError(getErrorMessage(submitError, isEditing ? "Unable to update material." : "Unable to add material."));
    }
  };
  if (error) return <RetryState message={getErrorMessage(error, "Unable to load materials.")} onRetry={() => void refetch()} />;
  return (
    <>
      <HeaderBlock title={title} description={description} search={search} setSearch={setSearch} />
      {formError ? <div className="mb-4"><ErrorState message={formError} /></div> : null}
      <form className="mb-4 grid gap-2 md:grid-cols-5" onSubmit={submit}>
        <input placeholder="Material Name" required value={form.name} onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))} />
        <select required value={form.unitId} onChange={(e) => setForm((p) => ({ ...p, unitId: e.target.value }))}>
          <option value="">Select Unit</option>
          {units.data?.map((unit) => <option value={unit.id} key={unit.id}>{unit.name} ({unit.code})</option>)}
        </select>
        <input placeholder="Description" value={form.description} onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))} />
        <div className="md:col-span-2 flex gap-2">
          <button className="onboard-btn-primary flex-1" disabled={create.isPending || update.isPending} type="submit">{create.isPending || update.isPending ? "Saving..." : isEditing ? "Update Material" : "Add Material"}</button>
          {isEditing && (
            <button className="rounded-xl border border-slate-300 px-3 flex-1 text-sm font-semibold text-slate-700" type="button" onClick={() => { setIsEditing(false); setForm({ id: "", name: "", unitId: "", description: "" }); setFormError(null); }}>Cancel</button>
          )}
        </div>
      </form>
      <SimpleTable rows={filtered.map((row) => ({ key: row.id, cells: [row.name, row.unit?.code ?? "-", row.description ?? "-", row.status], onDelete: () => remove.mutate(row.id), onEdit: () => { setIsEditing(true); setForm({ id: row.id, name: row.name, unitId: row.unitId ?? "", description: row.description ?? "" }); setFormError(null); } }))} columns={["Material", "Unit", "Description", "Status"]} emptyTitle="No materials added yet" />
    </>
  );
}

function ExpensePanel({ title, description, search, setSearch }: { title: string; description: string; search: string; setSearch: (v: string) => void }) {
  const { data, error, refetch } = useExpenseCategories();
  const create = useCreateExpenseCategory();
  const remove = useDeleteExpenseCategory();
  const update = useUpdateExpenseCategory();
  const [form, setForm] = useState({ id: "", name: "", description: "" });
  const [isEditing, setIsEditing] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const filtered = useMemo(() => (data ?? []).filter((row) => row.name.toLowerCase().includes(search.toLowerCase())), [data, search]);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    try {
      if (isEditing) {
        await update.mutateAsync({ id: form.id, payload: { name: form.name, description: form.description || undefined } });
        setIsEditing(false);
      } else {
        await create.mutateAsync({ name: form.name, description: form.description || undefined });
      }
      setForm({ id: "", name: "", description: "" });
    } catch (submitError) {
      setFormError(getErrorMessage(submitError, isEditing ? "Unable to update expense category." : "Unable to add expense category."));
    }
  };
  if (error) return <RetryState message={getErrorMessage(error, "Unable to load expense categories.")} onRetry={() => void refetch()} />;
  return (
    <>
      <HeaderBlock title={title} description={description} search={search} setSearch={setSearch} />
      {formError ? <div className="mb-4"><ErrorState message={formError} /></div> : null}
      <form className="mb-4 grid gap-2 md:grid-cols-4" onSubmit={submit}>
        <input placeholder="Expense Category" required value={form.name} onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))} />
        <input placeholder="Description" value={form.description} onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))} />
        <div className="md:col-span-2 flex gap-2">
          <button className="onboard-btn-primary flex-1" disabled={create.isPending || update.isPending} type="submit">{create.isPending || update.isPending ? "Saving..." : isEditing ? "Update Category" : "Add Category"}</button>
          {isEditing && (
            <button className="rounded-xl border border-slate-300 px-3 flex-1 text-sm font-semibold text-slate-700" type="button" onClick={() => { setIsEditing(false); setForm({ id: "", name: "", description: "" }); setFormError(null); }}>Cancel</button>
          )}
        </div>
      </form>
      <SimpleTable rows={filtered.map((row) => ({ key: row.id, cells: [row.name, row.description ?? "-", row.status], onDelete: () => remove.mutate(row.id), onEdit: () => { setIsEditing(true); setForm({ id: row.id, name: row.name, description: row.description ?? "" }); setFormError(null); } }))} columns={["Category", "Description", "Status"]} emptyTitle="No expense categories added yet" />
    </>
  );
}

function SimpleTable({
  columns,
  rows,
  emptyTitle
}: {
  columns: string[];
  rows: Array<{ key: string; cells: string[]; onDelete: () => void; onEdit?: () => void }>;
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
          <div className="flex gap-2">
            {row.onEdit && <button className="rounded-lg border border-slate-300 px-2 py-1 text-xs" onClick={row.onEdit}>Edit</button>}
            <button className="rounded-lg border border-slate-300 px-2 py-1 text-xs" onClick={row.onDelete}>Disable</button>
          </div>
        </div>
      ))}
    </div>
  );
}
