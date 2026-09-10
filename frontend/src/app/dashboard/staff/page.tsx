"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import {
  useStaffList,
  useCreateStaff,
  useUpdateStaff,
  useToggleStaffStatus,
  useRoles,
  usePlants
} from "@/modules/staff/hooks";
import { ErrorState, RetryState, EmptyState } from "@/components/feedback";
import { ButtonLoader, TableSkeleton } from "@/components/ui/loading";
import { errorMapper } from "@/utils/error";
import { ShieldAlert, Plus, Search, Filter, ShieldUser, Users, LayoutGrid, Table as TableIcon } from "lucide-react";
import { StaffDto } from "@/modules/staff/api";
import { useDashboardLayoutContext } from "@/components/dashboard/layout";

export default function StaffPage() {
  const { roleName } = useDashboardLayoutContext();
  const isOwner = roleName === "Owner";

  const [openAddModal, setOpenAddModal] = useState(false);
  const [openEditModal, setOpenEditModal] = useState(false);
  const [selectedStaff, setSelectedStaff] = useState<StaffDto | null>(null);
  const [viewMode, setViewMode] = useState<"CARD" | "TABLE">("TABLE");

  useEffect(() => {
    if (typeof window !== "undefined" && window.innerWidth < 768) {
      setViewMode("CARD");
    }
  }, []);

  // Filters state
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [plantFilter, setPlantFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  // Add Form state
  const [addForm, setAddForm] = useState({
    fullName: "",
    mobile: "",
    email: "",
    roleId: "",
    plantIds: [] as string[],
    password: "",
    confirmPassword: "",
    status: "ACTIVE" as "ACTIVE" | "INACTIVE",
    createCashier: false,
    cashierPlantId: "",
    openingBalance: "0"
  });
  const [addError, setAddError] = useState<string | null>(null);

  // Edit Form state
  const [editForm, setEditForm] = useState({
    fullName: "",
    mobile: "",
    email: "",
    roleId: "",
    plantIds: [] as string[],
    status: "ACTIVE" as "ACTIVE" | "INACTIVE"
  });
  const [editError, setEditError] = useState<string | null>(null);

  const { data: roles } = useRoles(isOwner);
  const { data: plants } = usePlants(isOwner);
  const { data: staffList, isLoading, error, refetch } = useStaffList(
    {
      page,
      pageSize: 10,
      search: search || undefined,
      roleId: roleFilter || undefined,
      plantId: plantFilter || undefined,
      status: statusFilter || undefined
    },
    isOwner
  );

  const createMutation = useCreateStaff();
  const updateMutation = useUpdateStaff();
  const toggleStatusMutation = useToggleStaffStatus();

  const handleToggleStatus = async (staff: StaffDto) => {
    const nextStatus = staff.status === "ACTIVE" ? "INACTIVE" : "ACTIVE";
    const msg =
      nextStatus === "INACTIVE"
        ? `Are you sure you want to deactivate ${staff.fullName}? This will atomically deactivate all their active cashier accounts and revoke their active login sessions.`
        : `Are you sure you want to activate ${staff.fullName}?`;

    if (!confirm(msg)) return;

    try {
      await toggleStatusMutation.mutateAsync({ id: staff.id, status: nextStatus });
    } catch (err) {
      alert(errorMapper(err).userMessage || "Failed to update staff status");
    }
  };

  const handleOpenEdit = (staff: StaffDto) => {
    setSelectedStaff(staff);
    setEditForm({
      fullName: staff.fullName,
      mobile: staff.mobile,
      email: staff.email || "",
      roleId: staff.role.id,
      plantIds: staff.memberships.map((m) => m.plant.id),
      status: staff.status
    });
    setEditError(null);
    setOpenEditModal(true);
  };

  const handleAddSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setAddError(null);

    if (!addForm.fullName) return setAddError("Full name is required");
    if (!addForm.mobile || !/^[0-9]{10}$/.test(addForm.mobile)) {
      return setAddError("Mobile must be a valid 10-digit number");
    }
    if (!addForm.roleId) return setAddError("Please select a role");
    if (addForm.plantIds.length === 0) return setAddError("Please assign at least one plant");
    if (!addForm.password || addForm.password.length < 8) {
      return setAddError("Password must be at least 8 characters");
    }
    if (addForm.password !== addForm.confirmPassword) {
      return setAddError("Passwords do not match");
    }

    if (addForm.createCashier) {
      if (!addForm.cashierPlantId) return setAddError("Please select a plant for the cashier account");
      if (!addForm.plantIds.includes(addForm.cashierPlantId)) {
        return setAddError("Cashier plant must be one of the assigned plants");
      }
      const opening = Number(addForm.openingBalance);
      if (Number.isNaN(opening) || opening < 0) {
        return setAddError("Opening balance must be 0 or a positive number");
      }
    }

    try {
      await createMutation.mutateAsync({
        fullName: addForm.fullName,
        mobile: addForm.mobile,
        email: addForm.email || null,
        roleId: addForm.roleId,
        plantIds: addForm.plantIds,
        password: addForm.password,
        status: addForm.status,
        createCashier: addForm.createCashier,
        cashierPlantId: addForm.createCashier ? addForm.cashierPlantId : undefined,
        openingBalance: addForm.createCashier ? Number(addForm.openingBalance) : 0
      });

      // Reset form
      setAddForm({
        fullName: "",
        mobile: "",
        email: "",
        roleId: "",
        plantIds: [],
        password: "",
        confirmPassword: "",
        status: "ACTIVE",
        createCashier: false,
        cashierPlantId: "",
        openingBalance: "0"
      });
      setOpenAddModal(false);
    } catch (err) {
      const mapped = errorMapper(err);
      if (mapped.code === "STAFF_DUPLICATE") {
        setAddError("A staff member with this mobile number or email already exists.");
        return;
      }
      setAddError(mapped.userMessage || "Failed to create staff member");
    }
  };

  const handleEditSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setEditError(null);

    if (!selectedStaff) return;

    if (!editForm.fullName) return setEditError("Full name is required");
    if (!editForm.mobile || !/^[0-9]{10}$/.test(editForm.mobile)) {
      return setEditError("Mobile must be a valid 10-digit number");
    }
    if (!editForm.roleId) return setEditError("Please select a role");
    if (editForm.plantIds.length === 0) return setEditError("Please assign at least one plant");

    // Warnings/Checks for removing active cashier plants
    const activeCashierPlants = selectedStaff.cashiersUser
      .filter((c) => c.isActive)
      .map((c) => c.plantId);

    const isRemovingActiveCashierPlant = activeCashierPlants.some(
      (pid) => !editForm.plantIds.includes(pid)
    );

    if (isRemovingActiveCashierPlant) {
      return setEditError(
        "A plant assignment cannot be removed while the staff member has an active Cashier account for that plant. Deactivate the Cashier account first."
      );
    }

    try {
      await updateMutation.mutateAsync({
        id: selectedStaff.id,
        payload: {
          fullName: editForm.fullName,
          mobile: editForm.mobile,
          email: editForm.email || null,
          roleId: editForm.roleId,
          plantIds: editForm.plantIds,
          status: editForm.status
        }
      });
      setOpenEditModal(false);
      setSelectedStaff(null);
    } catch (err) {
      const mapped = errorMapper(err);
      if (mapped.code === "LAST_OWNER_PROTECTION") {
        setEditError("Cannot demote or deactivate the last active Owner of the business.");
        return;
      }
      if (mapped.code === "STAFF_DUPLICATE") {
        setEditError("Another staff member with this mobile number or email already exists.");
        return;
      }
      setEditError(mapped.userMessage || "Failed to update staff member");
    }
  };

  const handlePlantCheckbox = (plantId: string, formType: "add" | "edit", checked: boolean) => {
    if (formType === "add") {
      const updated = checked
        ? [...addForm.plantIds, plantId]
        : addForm.plantIds.filter((id) => id !== plantId);
      setAddForm({ ...addForm, plantIds: updated });
    } else {
      const updated = checked
        ? [...editForm.plantIds, plantId]
        : editForm.plantIds.filter((id) => id !== plantId);
      setEditForm({ ...editForm, plantIds: updated });
    }
  };

  if (!isOwner) {
    return (
      <div className="space-y-6">
        <div>
          <h2 className="text-3xl font-semibold tracking-tight text-[#0F172A] md:text-4xl">
            Staff Management
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Create and manage staff members, configure roles, and assign plants.
          </p>
        </div>
        <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-start gap-3">
            <ShieldAlert className="mt-0.5 h-6 w-6 text-slate-500" />
            <div>
              <h3 className="text-lg font-semibold text-slate-900">Staff management is restricted to the account Owner</h3>
              <p className="mt-1 text-sm text-slate-600">
                You do not have permission to view or manage staff accounts. Please contact your business Owner for team administration.
              </p>
            </div>
          </div>
        </section>
      </div>
    );
  }

  if (isLoading) {
    return <TableSkeleton rows={5} columns={6} />;
  }

  if (error) {
    return <RetryState message="Unable to load staff list." onRetry={() => void refetch()} />;
  }

  const list = staffList?.rows ?? [];
  const activeRoles = roles ?? [];
  const activePlants = plants ?? [];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-1">
          <h2 className="text-3xl font-semibold tracking-tight text-[#0F172A] md:text-4xl">
            Staff Management
          </h2>
          <p className="text-sm text-slate-600">
            Create and manage staff members, configure roles, and assign plants.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setAddError(null);
            setOpenAddModal(true);
          }}
          className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-[#7A1F2B] px-4 text-sm font-semibold text-white shadow-sm hover:bg-[#5F1620]"
        >
          <Plus className="h-4 w-4" />
          Add Staff
        </button>
      </div>

      {/* Filters Bar & View Mode Switcher */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-slate-100">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Filter Staff Members
          </span>
          <div className="w-full sm:w-auto h-10 p-1 bg-slate-100/90 rounded-xl border border-slate-200 flex items-center flex-shrink-0">
            <button
              type="button"
              onClick={() => setViewMode("CARD")}
              className={`flex-1 sm:flex-initial h-full px-4 text-xs font-bold rounded-lg transition inline-flex items-center justify-center gap-1.5 ${
                viewMode === "CARD"
                  ? "bg-white text-[#7A1F2B] shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              <span>Cards</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode("TABLE")}
              className={`flex-1 sm:flex-initial h-full px-4 text-xs font-bold rounded-lg transition inline-flex items-center justify-center gap-1.5 ${
                viewMode === "TABLE"
                  ? "bg-white text-[#7A1F2B] shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <TableIcon className="h-3.5 w-3.5" />
              <span>Table</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3 top-2.5 h-4.5 w-4.5 text-slate-400" />
            <input
              type="text"
              placeholder="Search by name, mobile, email..."
              className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-2 text-sm placeholder-slate-400"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </div>

          <select
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
            value={roleFilter}
            onChange={(e) => {
              setRoleFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All Roles</option>
            {activeRoles.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>

          <select
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
            value={plantFilter}
            onChange={(e) => {
              setPlantFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All Plants</option>
            {activePlants.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>

          <select
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All Status</option>
            <option value="ACTIVE">Active Only</option>
            <option value="INACTIVE">Inactive Only</option>
          </select>
        </div>
      </div>

      {list.length === 0 ? (
        <EmptyState
          title="No staff members found"
          description="Create your first staff user to assign roles and manage plant access permissions."
          actionLabel="Add Staff Member"
          onAction={() => setOpenAddModal(true)}
        />
      ) : viewMode === "CARD" ? (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {list.map((staff) => {
              const isActive = staff.status === "ACTIVE";
              const activeCashiers = staff.cashiersUser.filter((c) => c.isActive);

              return (
                <div
                  key={staff.id}
                  className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-4.5 pl-6 shadow-sm hover:shadow-md transition space-y-3.5"
                >
                  <div className={`absolute left-0 top-0 bottom-0 w-1.5 ${isActive ? "bg-emerald-600" : "bg-rose-600"}`} />

                  {/* Header */}
                  <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
                    <div>
                      <h3 className="font-bold text-slate-900 text-base">{staff.fullName}</h3>
                      <div className="flex items-center gap-2 mt-1">
                        <span className="inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">
                          {staff.role.name}
                        </span>
                        <span className="text-xs font-mono text-slate-500">{staff.mobile}</span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleToggleStatus(staff)}
                      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        isActive
                          ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                          : "bg-rose-50 text-rose-700 border border-rose-200"
                      }`}
                    >
                      {isActive ? "Active" : "Inactive"}
                    </button>
                  </div>

                  {/* Details Grid */}
                  <div className="grid grid-cols-2 gap-2.5 text-xs">
                    <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                      <span className="text-slate-400 text-[11px] block font-medium">Email</span>
                      <span className="font-semibold text-slate-800 mt-0.5 block truncate">
                        {staff.email || "—"}
                      </span>
                    </div>
                    <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                      <span className="text-slate-400 text-[11px] block font-medium">Cashier Status</span>
                      <div className="mt-1 flex flex-wrap gap-1">
                        {activeCashiers.length > 0 ? (
                          activeCashiers.map((c) => {
                            const plant = activePlants.find((p) => p.id === c.plantId);
                            return (
                              <span
                                key={c.id}
                                className="inline-flex items-center rounded bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 text-[11px] font-bold text-emerald-700"
                              >
                                {plant?.name || "Active"}
                              </span>
                            );
                          })
                        ) : (
                          <span className="text-slate-400 italic">No account</span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Assigned Plants */}
                  <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-100 space-y-1">
                    <span className="text-slate-400 text-[11px] block font-medium">Assigned Plants</span>
                    {staff.memberships.length === 0 ? (
                      <span className="text-xs text-slate-400 italic">None</span>
                    ) : (
                      <div className="flex flex-wrap gap-1">
                        {staff.memberships.map((m) => (
                          <span
                            key={m.plant.id}
                            className="inline-flex items-center rounded-md bg-white border border-slate-200 px-2 py-0.5 text-xs font-semibold text-slate-700"
                          >
                            {m.plant.name}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Footer Actions */}
                  <div className="pt-2 border-t border-slate-100 flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => handleOpenEdit(staff)}
                      className="inline-flex items-center gap-1 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-[#7A1F2B] hover:bg-slate-50 transition"
                    >
                      Edit Staff
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Pagination Controls */}
          {staffList && staffList.total > 10 && (
            <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <span className="text-xs text-slate-500">
                Showing page {staffList.page} of {Math.ceil(staffList.total / staffList.pageSize)}
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={page === 1}
                  onClick={() => setPage(page - 1)}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={page * 10 >= staffList.total}
                  onClick={() => setPage(page + 1)}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm text-slate-500">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="px-6 py-4">Full Name</th>
                  <th className="px-6 py-4">Mobile</th>
                  <th className="px-6 py-4">Email</th>
                  <th className="px-6 py-4">Role</th>
                  <th className="px-6 py-4">Assigned Plants</th>
                  <th className="px-6 py-4">Cashier Status</th>
                  <th className="px-6 py-4 text-center">Status</th>
                  <th className="px-6 py-4 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {list.map((staff) => (
                  <tr key={staff.id} className="hover:bg-slate-50/55 transition">
                    <td className="px-6 py-4 font-semibold text-slate-900">{staff.fullName}</td>
                    <td className="px-6 py-4 font-mono">{staff.mobile}</td>
                    <td className="px-6 py-4">{staff.email || "—"}</td>
                    <td className="px-6 py-4">
                      <span className="inline-flex items-center gap-1 text-slate-800 font-medium">
                        {staff.role.name}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      {staff.memberships.length === 0 ? (
                        <span className="text-slate-400 italic">None</span>
                      ) : (
                        <div className="flex flex-wrap gap-1">
                          {staff.memberships.map((m) => (
                            <span
                              key={m.plant.id}
                              className="inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600"
                            >
                              {m.plant.name}
                            </span>
                          ))}
                        </div>
                      )}
                    </td>
                    <td className="px-6 py-4">
                      {staff.cashiersUser.filter((c) => c.isActive).length > 0 ? (
                        <div className="flex flex-wrap gap-1">
                          {staff.cashiersUser
                            .filter((c) => c.isActive)
                            .map((c) => {
                              const plant = activePlants.find((p) => p.id === c.plantId);
                              return (
                                <span
                                  key={c.id}
                                  className="inline-flex items-center rounded-md bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-xs font-semibold text-emerald-700"
                                >
                                  Cashier ({plant?.name || "Active"})
                                </span>
                              );
                            })}
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400 italic">No account</span>
                      )}
                    </td>
                    <td className="px-6 py-4 text-center">
                      <button
                        type="button"
                        onClick={() => handleToggleStatus(staff)}
                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          staff.status === "ACTIVE"
                            ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                            : "bg-rose-50 text-rose-700 border border-rose-200"
                        }`}
                      >
                        {staff.status === "ACTIVE" ? "Active" : "Inactive"}
                      </button>
                    </td>
                    <td className="px-6 py-4 text-center">
                      <button
                        type="button"
                        onClick={() => handleOpenEdit(staff)}
                        className="text-xs font-semibold text-[#7A1F2B] hover:text-[#5F1620] hover:underline"
                      >
                        Edit
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pagination Controls */}
          {staffList && staffList.total > 10 && (
            <div className="flex items-center justify-between border-t border-slate-200 px-6 py-4 bg-slate-50">
              <span className="text-xs text-slate-500">
                Showing page {staffList.page} of {Math.ceil(staffList.total / staffList.pageSize)}
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={page === 1}
                  onClick={() => setPage(page - 1)}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={page * 10 >= staffList.total}
                  onClick={() => setPage(page + 1)}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Add Staff Modal */}
      {openAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-end bg-black/40 backdrop-blur-sm p-4">
          <div className="h-full w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl flex flex-col">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <h3 className="text-lg font-semibold text-slate-900">Add Staff Member</h3>
              <button
                type="button"
                onClick={() => setOpenAddModal(false)}
                className="text-slate-400 hover:text-slate-600 font-bold"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleAddSubmit} className="mt-4 flex-1 space-y-4 overflow-y-auto pr-1">
              {addError && (
                <div className="rounded-lg bg-rose-50 border border-rose-200 p-3 text-sm text-rose-700 flex gap-2">
                  <ShieldAlert className="h-5 w-5 flex-shrink-0" />
                  <span>{addError}</span>
                </div>
              )}

              <div className="space-y-1">
                <label className="text-sm font-medium text-slate-700">Full Name</label>
                <input
                  type="text"
                  required
                  placeholder="Rahul Kumar"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  value={addForm.fullName}
                  onChange={(e) => setAddForm({ ...addForm, fullName: e.target.value })}
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-sm font-medium text-slate-700">Mobile</label>
                  <input
                    type="tel"
                    required
                    placeholder="9876543210"
                    maxLength={10}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
                    value={addForm.mobile}
                    onChange={(e) => setAddForm({ ...addForm, mobile: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-sm font-medium text-slate-700">Email (Optional)</label>
                  <input
                    type="email"
                    placeholder="rahul@example.com"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    value={addForm.email}
                    onChange={(e) => setAddForm({ ...addForm, email: e.target.value })}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-sm font-medium text-slate-700">Role</label>
                  <select
                    required
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                    value={addForm.roleId}
                    onChange={(e) => setAddForm({ ...addForm, roleId: e.target.value })}
                  >
                    <option value="">-- Select Role --</option>
                    {activeRoles.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-sm font-medium text-slate-700">Initial Status</label>
                  <select
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                    value={addForm.status}
                    onChange={(e) =>
                      setAddForm({ ...addForm, status: e.target.value as any })
                    }
                  >
                    <option value="ACTIVE">Active</option>
                    <option value="INACTIVE">Inactive</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-sm font-medium text-slate-700 block">Plant Assignments</label>
                <div className="grid grid-cols-2 gap-2 border border-slate-200 rounded-lg p-3 max-h-32 overflow-y-auto">
                  {activePlants.map((p) => (
                    <label key={p.id} className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        className="rounded border-slate-300 text-[#7A1F2B] focus:ring-[#7A1F2B]"
                        checked={addForm.plantIds.includes(p.id)}
                        onChange={(e) => handlePlantCheckbox(p.id, "add", e.target.checked)}
                      />
                      <span>{p.name}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-sm font-medium text-slate-700">Password</label>
                  <input
                    type="password"
                    required
                    placeholder="Min 8 characters"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    value={addForm.password}
                    onChange={(e) => setAddForm({ ...addForm, password: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-sm font-medium text-slate-700">Confirm Password</label>
                  <input
                    type="password"
                    required
                    placeholder="Confirm password"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    value={addForm.confirmPassword}
                    onChange={(e) => setAddForm({ ...addForm, confirmPassword: e.target.value })}
                  />
                </div>
              </div>

              {/* Optional Cashier Block */}
              <div className="border-t border-slate-100 pt-3 space-y-3">
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="createCashier"
                    className="rounded border-slate-300 text-[#7A1F2B] focus:ring-[#7A1F2B]"
                    checked={addForm.createCashier}
                    onChange={(e) => setAddForm({ ...addForm, createCashier: e.target.checked })}
                  />
                  <label htmlFor="createCashier" className="text-sm font-semibold text-slate-800 cursor-pointer">
                    Create Cashier Account atomically
                  </label>
                </div>

                {addForm.createCashier && (
                  <div className="rounded-lg bg-slate-50 border border-slate-200 p-3 space-y-3">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="text-xs font-semibold text-slate-600">Cashier Plant</label>
                        <select
                          required={addForm.createCashier}
                          className="w-full rounded-lg border border-slate-300 px-2 py-1.5 text-xs bg-white"
                          value={addForm.cashierPlantId}
                          onChange={(e) => setAddForm({ ...addForm, cashierPlantId: e.target.value })}
                        >
                          <option value="">-- Choose Plant --</option>
                          {activePlants
                            .filter((p) => addForm.plantIds.includes(p.id))
                            .map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.name}
                              </option>
                            ))}
                        </select>
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-semibold text-slate-600">Opening Balance</label>
                        <input
                          type="number"
                          step="0.01"
                          required={addForm.createCashier}
                          className="w-full rounded-lg border border-slate-300 px-2 py-1.5 text-xs font-mono"
                          placeholder="0.00"
                          value={addForm.openingBalance}
                          onChange={(e) => setAddForm({ ...addForm, openingBalance: e.target.value })}
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <div className="border-t border-slate-100 pt-4 flex gap-2 justify-end">
                <button
                  type="button"
                  onClick={() => setOpenAddModal(false)}
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <ButtonLoader
                  type="submit"
                  isLoading={createMutation.isPending}
                  loadingText="Creating..."
                  className="rounded-lg bg-[#7A1F2B] px-4 py-2 text-sm font-semibold text-white hover:bg-[#5F1620] disabled:opacity-50"
                >
                  Create Staff
                </ButtonLoader>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Staff Modal */}
      {openEditModal && selectedStaff && (
        <div className="fixed inset-0 z-50 flex items-center justify-end bg-black/40 backdrop-blur-sm p-4">
          <div className="h-full w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl flex flex-col">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <h3 className="text-lg font-semibold text-slate-900">Edit Staff Member</h3>
              <button
                type="button"
                onClick={() => setOpenEditModal(false)}
                className="text-slate-400 hover:text-slate-600 font-bold"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleEditSubmit} className="mt-4 flex-1 space-y-4 overflow-y-auto pr-1">
              {editError && (
                <div className="rounded-lg bg-rose-50 border border-rose-200 p-3 text-sm text-rose-700 flex gap-2">
                  <ShieldAlert className="h-5 w-5 flex-shrink-0" />
                  <span>{editError}</span>
                </div>
              )}

              <div className="space-y-1">
                <label className="text-sm font-medium text-slate-700">Full Name</label>
                <input
                  type="text"
                  required
                  placeholder="Rahul Kumar"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  value={editForm.fullName}
                  onChange={(e) => setEditForm({ ...editForm, fullName: e.target.value })}
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-sm font-medium text-slate-700">Mobile</label>
                  <input
                    type="tel"
                    required
                    placeholder="9876543210"
                    maxLength={10}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
                    value={editForm.mobile}
                    onChange={(e) => setEditForm({ ...editForm, mobile: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-sm font-medium text-slate-700">Email (Optional)</label>
                  <input
                    type="email"
                    placeholder="rahul@example.com"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    value={editForm.email}
                    onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-sm font-medium text-slate-700">Role</label>
                  <select
                    required
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                    value={editForm.roleId}
                    onChange={(e) => setEditForm({ ...editForm, roleId: e.target.value })}
                  >
                    <option value="">-- Select Role --</option>
                    {activeRoles.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-sm font-medium text-slate-700">Status</label>
                  <select
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                    value={editForm.status}
                    onChange={(e) =>
                      setEditForm({ ...editForm, status: e.target.value as any })
                    }
                  >
                    <option value="ACTIVE">Active</option>
                    <option value="INACTIVE">Inactive</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-sm font-medium text-slate-700 block">Plant Assignments</label>
                <div className="grid grid-cols-2 gap-2 border border-slate-200 rounded-lg p-3 max-h-32 overflow-y-auto">
                  {activePlants.map((p) => (
                    <label key={p.id} className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        className="rounded border-slate-300 text-[#7A1F2B] focus:ring-[#7A1F2B]"
                        checked={editForm.plantIds.includes(p.id)}
                        onChange={(e) => handlePlantCheckbox(p.id, "edit", e.target.checked)}
                      />
                      <span>{p.name}</span>
                    </label>
                  ))}
                </div>
              </div>

              {selectedStaff.cashiersUser.filter((c) => c.isActive).length > 0 && (
                <div className="rounded-lg bg-amber-50 border border-amber-200 p-3 text-xs text-amber-800 flex gap-2">
                  <ShieldAlert className="h-4 w-4 flex-shrink-0" />
                  <span>
                    Warning: This staff member has active cashier accounts. Removing plant assignments
                    for active cashier plants is restricted. Deactivating staff will atomically deactivate cashier accounts.
                  </span>
                </div>
              )}

              <div className="border-t border-slate-100 pt-4 flex gap-2 justify-end">
                <button
                  type="button"
                  onClick={() => setOpenEditModal(false)}
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <ButtonLoader
                  type="submit"
                  isLoading={updateMutation.isPending}
                  loadingText="Saving..."
                  className="rounded-lg bg-[#7A1F2B] px-4 py-2 text-sm font-semibold text-white hover:bg-[#5F1620] disabled:opacity-50"
                >
                  Save Changes
                </ButtonLoader>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
