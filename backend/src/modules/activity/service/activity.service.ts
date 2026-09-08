import { Prisma } from "@prisma/client";
import { AppError } from "../../../core/exceptions/app-error";
import { prisma } from "../../../core/prisma/client";

export type ActivityCategory =
  | "PRODUCTION"
  | "SALES"
  | "PURCHASES"
  | "EXPENSES"
  | "PAYMENTS"
  | "INVENTORY"
  | "LABOUR"
  | "PLANT"
  | "STAFF";

type ActivityDefinition = {
  category: ActivityCategory;
  title: string;
  href: string;
};

const ACTIVITY_DEFINITIONS: Record<string, ActivityDefinition> = {
  PRODUCTION_CREATED: { category: "PRODUCTION", title: "Production recorded", href: "/dashboard/production" },
  SALE_CREATED: { category: "SALES", title: "Sale created", href: "/dashboard/sales" },
  SALE_CANCELLED: { category: "SALES", title: "Sale cancelled", href: "/dashboard/sales" },
  MATERIAL_SALE_CREATED: { category: "SALES", title: "Material sale created", href: "/dashboard/sales" },
  MATERIAL_SALE_CANCELLED: { category: "SALES", title: "Material sale cancelled", href: "/dashboard/sales" },
  MATERIAL_PURCHASE_CREATED: { category: "PURCHASES", title: "Material purchase recorded", href: "/dashboard/material-purchases" },
  MATERIAL_PURCHASE_DELETED: { category: "PURCHASES", title: "Material purchase deleted", href: "/dashboard/material-purchases" },
  PURCHASE_CREATED: { category: "PURCHASES", title: "Purchase recorded", href: "/dashboard/material-purchases" },
  MATERIAL_PURCHASE_DELETED: { category: "PURCHASES", title: "Material purchase deleted", href: "/dashboard/material-purchases" },
  EXPENSE_CREATED: { category: "EXPENSES", title: "Expense recorded", href: "/dashboard/expenses" },
  EXPENSE_UPDATED: { category: "EXPENSES", title: "Expense updated", href: "/dashboard/expenses" },
  EXPENSE_CANCELLED: { category: "EXPENSES", title: "Expense cancelled", href: "/dashboard/expenses" },
  CUSTOMER_PAYMENT_CREATED: { category: "PAYMENTS", title: "Customer payment received", href: "/dashboard/customers" },
  CUSTOMER_PAYMENT_RECEIVED: { category: "PAYMENTS", title: "Customer payment received", href: "/dashboard/customers" },
  CUSTOMER_PAYMENT_REVERSED: { category: "PAYMENTS", title: "Customer payment reversed", href: "/dashboard/customers" },
  VENDOR_PAYMENT_CREATED: { category: "PAYMENTS", title: "Vendor payment recorded", href: "/dashboard/vendors" },
  VENDOR_PAYMENT_REVERSED: { category: "PAYMENTS", title: "Vendor payment reversed", href: "/dashboard/vendors" },
  MATERIAL_ADJUSTMENT_CREATED: { category: "INVENTORY", title: "Material stock adjusted", href: "/dashboard/material-adjustments" },
  FINISHED_GOODS_ADJUSTMENT_CREATED: { category: "INVENTORY", title: "Finished stock adjusted", href: "/dashboard/production" },
  DAMAGE_ENTRY_CREATED: { category: "INVENTORY", title: "Damaged bricks recorded", href: "/dashboard/production" },
  DAMAGED_BRICK_ENTRY_CREATED: { category: "INVENTORY", title: "Damaged bricks recorded", href: "/dashboard/production" },
  LABOUR_WORK_CREATED: { category: "LABOUR", title: "Labour work recorded", href: "/dashboard/labour/work-entries" },
  LABOUR_WORK_ENTRY_CREATED: { category: "LABOUR", title: "Labour work recorded", href: "/dashboard/labour/work-entries" },
  LABOUR_BULK_WORK_ENTRY_CREATED: { category: "LABOUR", title: "Bulk labour work recorded", href: "/dashboard/labour/work-entries" },
  LABOUR_WORK_ENTRY_REVERSED: { category: "LABOUR", title: "Labour work reversed", href: "/dashboard/labour/work-entries" },
  LABOUR_PAYMENT_CREATED: { category: "LABOUR", title: "Labour payment recorded", href: "/dashboard/labour/payments" },
  LABOUR_PAYMENT_REVERSED: { category: "LABOUR", title: "Labour payment reversed", href: "/dashboard/labour/payments" },
  PLANT_CREATED: { category: "PLANT", title: "Plant created", href: "/dashboard/plants" },
  PLANT_UPDATED: { category: "PLANT", title: "Plant updated", href: "/dashboard/plants" },
  PLANT_RESPONSIBLE_CHANGED: { category: "PLANT", title: "Responsible person changed", href: "/dashboard/plants" },
  STAFF_CREATED: { category: "STAFF", title: "Staff member created", href: "/dashboard/staff" },
  STAFF_UPDATED: { category: "STAFF", title: "Staff member updated", href: "/dashboard/staff" },
  STAFF_ROLE_CHANGED: { category: "STAFF", title: "Staff role changed", href: "/dashboard/staff" },
  STAFF_PLANTS_CHANGED: { category: "STAFF", title: "Staff plant access changed", href: "/dashboard/staff" },
  STAFF_STATUS_CHANGED: { category: "STAFF", title: "Staff status changed", href: "/dashboard/staff" },
  STAFF_ACTIVATED: { category: "STAFF", title: "Staff member activated", href: "/dashboard/staff" },
  STAFF_DEACTIVATED: { category: "STAFF", title: "Staff member deactivated", href: "/dashboard/staff" }
};

const categoriesForRole = (roleName: string): ActivityCategory[] => {
  if (roleName === "Supervisor") return ["PRODUCTION", "INVENTORY", "LABOUR", "PLANT"];
  if (roleName === "Accountant") return ["SALES", "PURCHASES", "EXPENSES", "PAYMENTS", "PLANT"];
  return ["PRODUCTION", "SALES", "PURCHASES", "EXPENSES", "PAYMENTS", "INVENTORY", "LABOUR", "PLANT", "STAFF"];
};

const staffActions = () => Object.entries(ACTIVITY_DEFINITIONS)
  .filter(([, definition]) => definition.category === "STAFF")
  .map(([action]) => action);

const startOfIndiaDate = (date: string) => new Date(`${date}T00:00:00+05:30`);
const endOfIndiaDate = (date: string) => new Date(`${date}T23:59:59.999+05:30`);

const asRecord = (value: Prisma.JsonValue | null): Record<string, unknown> => {
  if (!value || Array.isArray(value) || typeof value !== "object") return {};
  return value as Record<string, unknown>;
};

const safeString = (value: unknown) => (typeof value === "string" && value.trim() ? value.trim() : null);
const safeNumber = (value: unknown) => {
  const n = typeof value === "number" ? value : typeof value === "string" ? Number(value) : Number.NaN;
  return Number.isFinite(n) ? n : null;
};

function detailFor(action: string, value: Prisma.JsonValue | null) {
  const row = asRecord(value);
  switch (action) {
    case "SALE_CREATED":
    case "MATERIAL_SALE_CREATED": {
      const invoice = safeString(row.invoiceNumber);
      const amount = safeNumber(row.totalAmount);
      return invoice && amount !== null ? `${invoice} · ₹${amount.toLocaleString("en-IN")}` : invoice ?? (amount !== null ? `₹${amount.toLocaleString("en-IN")}` : null);
    }
    case "SALE_CANCELLED":
    case "MATERIAL_SALE_CANCELLED": {
      const invoice = safeString(row.invoiceNumber);
      return invoice ? `Cancelled: ${invoice}` : "Sale cancelled";
    }
    case "PRODUCTION_CREATED": {
      const quantity = safeNumber(row.quantityProduced);
      return quantity !== null ? `${quantity.toLocaleString("en-IN")} pcs` : null;
    }
    case "MATERIAL_PURCHASE_CREATED":
    case "PURCHASE_CREATED":
    case "EXPENSE_CREATED":
    case "CUSTOMER_PAYMENT_CREATED":
    case "CUSTOMER_PAYMENT_RECEIVED":
    case "VENDOR_PAYMENT_CREATED":
    case "LABOUR_PAYMENT_CREATED":
    case "LABOUR_PAYMENT_REVERSED": {
      const amount = safeNumber(row.totalAmount ?? row.amount ?? row.finalAmount);
      return amount !== null ? `₹${amount.toLocaleString("en-IN")}` : null;
    }
    case "MATERIAL_PURCHASE_DELETED": {
      const bill = safeString(row.billNumber);
      return bill ? `Deleted: ${bill}` : "Purchase deleted";
    }
    case "MATERIAL_ADJUSTMENT_CREATED":
    case "FINISHED_GOODS_ADJUSTMENT_CREATED":
    case "DAMAGE_ENTRY_CREATED":
    case "DAMAGED_BRICK_ENTRY_CREATED": {
      const quantity = safeNumber(row.quantity);
      return quantity !== null ? `${quantity.toLocaleString("en-IN")} units` : null;
    }
    case "LABOUR_WORK_CREATED":
    case "LABOUR_WORK_ENTRY_CREATED":
    case "LABOUR_BULK_WORK_ENTRY_CREATED":
    case "LABOUR_WORK_ENTRY_REVERSED": {
      const amount = safeNumber(row.finalAmount ?? row.totalAmount);
      return amount !== null ? `₹${amount.toLocaleString("en-IN")}` : null;
    }
    default:
      return null;
  }
}

export class ActivityService {
  private async allowedPlantIds(input: { tenantId: string; userId: string; roleName: string; plantId?: string }) {
    if (input.roleName === "Owner") {
      const plants = await prisma.plant.findMany({
        where: { tenantId: input.tenantId, status: "ACTIVE", deletedAt: null },
        select: { id: true }
      });
      const ids = plants.map((row) => row.id);
      if (input.plantId && !ids.includes(input.plantId)) {
        throw new AppError("You are not authorized to access activity for this plant", 403, "PLANT_ACCESS_FORBIDDEN");
      }
      return input.plantId ? [input.plantId] : ids;
    }

    const memberships = await prisma.userPlant.findMany({
      where: {
        tenantId: input.tenantId,
        userId: input.userId,
        isActive: true,
        plant: { status: "ACTIVE", deletedAt: null }
      },
      select: { plantId: true }
    });
    const ids = memberships.map((row) => row.plantId);
    if (!ids.length) {
      throw new AppError("No active plant access is assigned to this user", 403, "PLANT_ACCESS_REQUIRED");
    }
    if (input.plantId && !ids.includes(input.plantId)) {
      throw new AppError("You are not authorized to access activity for this plant", 403, "PLANT_ACCESS_FORBIDDEN");
    }
    return input.plantId ? [input.plantId] : ids;
  }

  async listActors(input: { tenantId: string; userId: string; roleName: string; plantId?: string }) {
    const plantIds = await this.allowedPlantIds(input);
    const visibleCategories = categoriesForRole(input.roleName);
    const allowedActions = Object.entries(ACTIVITY_DEFINITIONS)
      .filter(([, definition]) => visibleCategories.includes(definition.category))
      .map(([action]) => action);
    const allowTenantLevelStaff = !input.plantId && visibleCategories.includes("STAFF");
    const plantScope: Prisma.AuditLogWhereInput = allowTenantLevelStaff
      ? { OR: [{ plantId: { in: plantIds } }, { plantId: null, action: { in: staffActions() } }] }
      : { plantId: { in: plantIds } };

    const actorRows = await prisma.auditLog.findMany({
      where: {
        tenantId: input.tenantId,
        ...plantScope,
        userId: { not: null },
        action: { in: allowedActions }
      },
      select: { userId: true },
      distinct: ["userId"]
    });
    const actorIds = actorRows.flatMap((row) => (row.userId ? [row.userId] : []));
    if (!actorIds.length) return [];

    return prisma.user.findMany({
      where: { tenantId: input.tenantId, id: { in: actorIds }, deletedAt: null },
      select: { id: true, fullName: true },
      orderBy: { fullName: "asc" }
    });
  }

  async list(input: {
    tenantId: string;
    userId: string;
    roleName: string;
    plantId?: string;
    actorUserId?: string;
    category?: ActivityCategory;
    from?: string;
    to?: string;
    page?: number;
    pageSize?: number;
  }) {
    const plantIds = await this.allowedPlantIds(input);
    const visibleCategories = categoriesForRole(input.roleName);

    if (input.category && !visibleCategories.includes(input.category)) {
      throw new AppError("This activity category is not available for your role", 403, "ACTIVITY_CATEGORY_FORBIDDEN");
    }

    if (input.actorUserId) {
      const actor = await prisma.user.findFirst({
        where: { id: input.actorUserId, tenantId: input.tenantId, deletedAt: null },
        select: { id: true }
      });
      if (!actor) throw new AppError("Activity actor is not available in this tenant", 400, "ACTIVITY_ACTOR_INVALID");
    }

    const allowedActions = Object.entries(ACTIVITY_DEFINITIONS)
      .filter(([, definition]) => visibleCategories.includes(definition.category))
      .filter(([, definition]) => !input.category || definition.category === input.category)
      .map(([action]) => action);

    const page = Math.max(1, input.page ?? 1);
    const pageSize = Math.min(100, Math.max(1, input.pageSize ?? 30));
    const allowTenantLevelStaff = !input.plantId && visibleCategories.includes("STAFF") && (!input.category || input.category === "STAFF");

    const plantScope: Prisma.AuditLogWhereInput = allowTenantLevelStaff
      ? { OR: [{ plantId: { in: plantIds } }, { plantId: null, action: { in: staffActions() } }] }
      : { plantId: { in: plantIds } };

    const where: Prisma.AuditLogWhereInput = {
      tenantId: input.tenantId,
      ...plantScope,
      action: { in: allowedActions },
      ...(input.actorUserId ? { userId: input.actorUserId } : {}),
      ...(input.from || input.to
        ? {
            createdAt: {
              ...(input.from ? { gte: startOfIndiaDate(input.from) } : {}),
              ...(input.to ? { lte: endOfIndiaDate(input.to) } : {})
            }
          }
        : {})
    };

    const [rows, total] = await prisma.$transaction([
      prisma.auditLog.findMany({
        where,
        select: {
          id: true,
          action: true,
          entityType: true,
          entityId: true,
          newValue: true,
          createdAt: true,
          user: { select: { id: true, fullName: true } },
          plant: { select: { id: true, name: true } }
        },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        skip: (page - 1) * pageSize,
        take: pageSize
      }),
      prisma.auditLog.count({ where })
    ]);

    return {
      rows: rows.flatMap((row) => {
        const definition = ACTIVITY_DEFINITIONS[row.action];
        if (!definition) return [];
        return [
          {
            id: row.id,
            occurredAt: row.createdAt,
            action: row.action,
            category: definition.category,
            title: definition.title,
            detail: detailFor(row.action, row.newValue),
            href: definition.href,
            plant: row.plant ? { id: row.plant.id, name: row.plant.name } : null,
            actor: row.user ? { id: row.user.id, name: row.user.fullName } : null,
            entityType: row.entityType,
            entityId: row.entityId
          }
        ];
      }),
      total,
      page,
      pageSize,
      generatedAt: new Date().toISOString()
    };
  }
}
