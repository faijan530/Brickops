"use client";

import Link from "next/link";
import { FormEvent, useMemo, useState } from "react";
import { AuthGuard } from "@/components/auth/auth-guard";
import {
  useBricks,
  useCreateBrick,
  useCreateCustomer,
  useCreateExpenseCategory,
  useCreateMaterial,
  useCreateUnit,
  useCreateVendor,
  useCustomers,
  useDeleteBrick,
  useDeleteCustomer,
  useDeleteExpenseCategory,
  useDeleteMaterial,
  useDeleteUnit,
  useDeleteVendor,
  useExpenseCategories,
  useMaterials,
  useMasterSyncVersion,
  useSyncMasters,
  useUnits,
  useVendors
} from "@/modules/master-data/hooks";

type TabKey = "bricks" | "units" | "materials" | "expenses" | "customers" | "vendors";

export default function MasterDataPage() {
  const [tab, setTab] = useState<TabKey>("bricks");
  const syncMutation = useSyncMasters();
  const version = useMasterSyncVersion();

  const tabs: Array<{ key: TabKey; label: string }> = useMemo(
    () => [
      { key: "bricks", label: "Brick Sizes" },
      { key: "units", label: "Units" },
      { key: "materials", label: "Materials" },
      { key: "expenses", label: "Expense Categories" },
      { key: "customers", label: "Customers" },
      { key: "vendors", label: "Vendors" }
    ],
    []
  );

  return (
    <AuthGuard>
      <main className="min-h-screen p-6">
        <div className="mx-auto max-w-6xl space-y-4">
          <div className="flex items-center justify-between">
            <h1 className="text-2xl font-semibold">Master Data Management</h1>
            <div className="flex items-center gap-2">
              <button className="rounded bg-slate-200 px-3 py-2 text-sm" onClick={() => syncMutation.mutate()} disabled={syncMutation.isPending}>
                {syncMutation.isPending ? "Syncing..." : "Sync Offline Cache"}
              </button>
              <Link className="rounded bg-slate-800 px-3 py-2 text-sm text-white" href="/dashboard">Back</Link>
            </div>
          </div>

          <p className="text-sm text-slate-600">Current sync version: {version.data?.version ?? "not synced"}</p>

          <div className="flex flex-wrap gap-2">
            {tabs.map((item) => (
              <button
                key={item.key}
                className={`rounded px-3 py-2 text-sm ${tab === item.key ? "bg-slate-900 text-white" : "bg-slate-100"}`}
                onClick={() => setTab(item.key)}
              >
                {item.label}
              </button>
            ))}
          </div>

          {tab === "bricks" && <BricksSection />}
          {tab === "units" && <UnitsSection />}
          {tab === "materials" && <MaterialsSection />}
          {tab === "expenses" && <ExpenseSection />}
          {tab === "customers" && <CustomersSection />}
          {tab === "vendors" && <VendorsSection />}
        </div>
      </main>
    </AuthGuard>
  );
}

function BricksSection() {
  const [name, setName] = useState("");
  const [sizeLabel, setSizeLabel] = useState("");
  const [description, setDescription] = useState("");
  const { data } = useBricks();
  const create = useCreateBrick();
  const remove = useDeleteBrick();

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    await create.mutateAsync({ name, sizeLabel, description: description || undefined });
    setName("");
    setSizeLabel("");
    setDescription("");
  };

  return (
    <section className="rounded bg-white p-4 shadow">
      <h2 className="font-medium">Brick Sizes</h2>
      <form className="mt-3 grid gap-2 md:grid-cols-4" onSubmit={submit}>
        <input className="rounded border p-2" placeholder="Name" value={name} onChange={(e) => setName(e.target.value)} required />
        <input className="rounded border p-2" placeholder="Size Label" value={sizeLabel} onChange={(e) => setSizeLabel(e.target.value)} required />
        <input className="rounded border p-2" placeholder="Description" value={description} onChange={(e) => setDescription(e.target.value)} />
        <button className="rounded bg-slate-900 p-2 text-white" disabled={create.isPending}>Add</button>
      </form>
      <div className="mt-4 space-y-2">
        {data?.map((row) => <Row key={row.id} name={`${row.name} (${row.sizeLabel})`} sub={row.description ?? "-"} onDelete={() => remove.mutate(row.id)} />)}
      </div>
    </section>
  );
}

function UnitsSection() {
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const { data } = useUnits();
  const create = useCreateUnit();
  const remove = useDeleteUnit();

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    await create.mutateAsync({ name, code });
    setName("");
    setCode("");
  };

  return (
    <section className="rounded bg-white p-4 shadow">
      <h2 className="font-medium">Units</h2>
      <form className="mt-3 grid gap-2 md:grid-cols-3" onSubmit={submit}>
        <input className="rounded border p-2" placeholder="Unit Name" value={name} onChange={(e) => setName(e.target.value)} required />
        <input className="rounded border p-2" placeholder="Code" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} required />
        <button className="rounded bg-slate-900 p-2 text-white" disabled={create.isPending}>Add</button>
      </form>
      <div className="mt-4 space-y-2">
        {data?.map((row) => <Row key={row.id} name={`${row.name} (${row.code})`} onDelete={() => remove.mutate(row.id)} />)}
      </div>
    </section>
  );
}

function MaterialsSection() {
  const [name, setName] = useState("");
  const [unitId, setUnitId] = useState("");
  const [description, setDescription] = useState("");
  const { data } = useMaterials();
  const units = useUnits();
  const create = useCreateMaterial();
  const remove = useDeleteMaterial();

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    await create.mutateAsync({ name, unitId, description: description || undefined });
    setName("");
    setDescription("");
  };

  return (
    <section className="rounded bg-white p-4 shadow">
      <h2 className="font-medium">Materials</h2>
      <form className="mt-3 grid gap-2 md:grid-cols-4" onSubmit={submit}>
        <input className="rounded border p-2" placeholder="Material Name" value={name} onChange={(e) => setName(e.target.value)} required />
        <select className="rounded border p-2" value={unitId} onChange={(e) => setUnitId(e.target.value)} required>
          <option value="">Select Unit</option>
          {units.data?.map((u) => <option value={u.id} key={u.id}>{u.name} ({u.code})</option>)}
        </select>
        <input className="rounded border p-2" placeholder="Description" value={description} onChange={(e) => setDescription(e.target.value)} />
        <button className="rounded bg-slate-900 p-2 text-white" disabled={create.isPending}>Add</button>
      </form>
      <div className="mt-4 space-y-2">
        {data?.map((row) => <Row key={row.id} name={row.name} sub={row.unit ? `Unit: ${row.unit.name} (${row.unit.code})` : "-"} onDelete={() => remove.mutate(row.id)} />)}
      </div>
    </section>
  );
}

function ExpenseSection() {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const { data } = useExpenseCategories();
  const create = useCreateExpenseCategory();
  const remove = useDeleteExpenseCategory();

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    await create.mutateAsync({ name, description: description || undefined });
    setName("");
    setDescription("");
  };

  return (
    <section className="rounded bg-white p-4 shadow">
      <h2 className="font-medium">Expense Categories</h2>
      <form className="mt-3 grid gap-2 md:grid-cols-3" onSubmit={submit}>
        <input className="rounded border p-2" placeholder="Category" value={name} onChange={(e) => setName(e.target.value)} required />
        <input className="rounded border p-2" placeholder="Description" value={description} onChange={(e) => setDescription(e.target.value)} />
        <button className="rounded bg-slate-900 p-2 text-white" disabled={create.isPending}>Add</button>
      </form>
      <div className="mt-4 space-y-2">
        {data?.map((row) => <Row key={row.id} name={row.name} sub={row.description ?? "-"} onDelete={() => remove.mutate(row.id)} />)}
      </div>
    </section>
  );
}

function CustomersSection() {
  const [name, setName] = useState("");
  const [mobile, setMobile] = useState("");
  const [gstin, setGstin] = useState("");
  const [address, setAddress] = useState("");
  const [district, setDistrict] = useState("");
  const [state, setState] = useState("");
  const { data } = useCustomers();
  const create = useCreateCustomer();
  const remove = useDeleteCustomer();

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    await create.mutateAsync({ name, mobile: mobile || undefined, gstin: gstin || undefined, address: address || undefined, district: district || undefined, state: state || undefined });
    setName(""); setMobile(""); setGstin(""); setAddress(""); setDistrict(""); setState("");
  };

  return (
    <section className="rounded bg-white p-4 shadow">
      <h2 className="font-medium">Customers</h2>
      <form className="mt-3 grid gap-2 md:grid-cols-4" onSubmit={submit}>
        <input className="rounded border p-2" placeholder="Name" value={name} onChange={(e) => setName(e.target.value)} required />
        <input className="rounded border p-2" placeholder="Mobile" value={mobile} onChange={(e) => setMobile(e.target.value)} />
        <input className="rounded border p-2" placeholder="GSTIN" value={gstin} onChange={(e) => setGstin(e.target.value.toUpperCase())} />
        <input className="rounded border p-2" placeholder="Address" value={address} onChange={(e) => setAddress(e.target.value)} />
        <input className="rounded border p-2" placeholder="District" value={district} onChange={(e) => setDistrict(e.target.value)} />
        <input className="rounded border p-2" placeholder="State" value={state} onChange={(e) => setState(e.target.value)} />
        <button className="rounded bg-slate-900 p-2 text-white md:col-span-2" disabled={create.isPending}>Add</button>
      </form>
      <div className="mt-4 space-y-2">
        {data?.map((row) => <Row key={row.id} name={row.name} sub={[row.mobile, row.gstin, row.district, row.state].filter(Boolean).join(" | ")} onDelete={() => remove.mutate(row.id)} />)}
      </div>
    </section>
  );
}

function VendorsSection() {
  const [name, setName] = useState("");
  const [mobile, setMobile] = useState("");
  const [gstin, setGstin] = useState("");
  const [address, setAddress] = useState("");
  const { data } = useVendors();
  const create = useCreateVendor();
  const remove = useDeleteVendor();

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    await create.mutateAsync({ name, mobile: mobile || undefined, gstin: gstin || undefined, address: address || undefined });
    setName(""); setMobile(""); setGstin(""); setAddress("");
  };

  return (
    <section className="rounded bg-white p-4 shadow">
      <h2 className="font-medium">Vendors</h2>
      <form className="mt-3 grid gap-2 md:grid-cols-4" onSubmit={submit}>
        <input className="rounded border p-2" placeholder="Name" value={name} onChange={(e) => setName(e.target.value)} required />
        <input className="rounded border p-2" placeholder="Mobile" value={mobile} onChange={(e) => setMobile(e.target.value)} />
        <input className="rounded border p-2" placeholder="GSTIN" value={gstin} onChange={(e) => setGstin(e.target.value.toUpperCase())} />
        <input className="rounded border p-2" placeholder="Address" value={address} onChange={(e) => setAddress(e.target.value)} />
        <button className="rounded bg-slate-900 p-2 text-white md:col-span-4" disabled={create.isPending}>Add</button>
      </form>
      <div className="mt-4 space-y-2">
        {data?.map((row) => <Row key={row.id} name={row.name} sub={[row.mobile, row.gstin, row.address].filter(Boolean).join(" | ")} onDelete={() => remove.mutate(row.id)} />)}
      </div>
    </section>
  );
}

function Row({ name, sub, onDelete }: { name: string; sub?: string; onDelete: () => void }) {
  return (
    <div className="flex items-center justify-between rounded border p-3">
      <div>
        <p className="font-medium">{name}</p>
        {sub ? <p className="text-xs text-slate-600">{sub}</p> : null}
      </div>
      <button className="rounded bg-red-100 px-2 py-1 text-xs" onClick={onDelete}>Disable</button>
    </div>
  );
}
