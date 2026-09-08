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
};

const ACTIVITY_DEFINITIONS: Record<string, ActivityDefinition> = {
  PRODUCTION_CREATED: { category: "PRODUCTION", title: "Production recorded" },
  SALE_CREATED: { category: "SALES", title: "Sale created" },
  SALE_CANCELLED: { category: "SALES", title: "Sale cancelled" },
  MATERIAL_PURCHASE_CREATED: { category: "PURCHASES", title: "Material purchase recorded" },
  PURCHASE_CREATED: { category: "PURCHASES", title: "Purchase recorded" },
  EXPENSE_CREATED: { category: "EXPENSES", title: "Expense recorded" },
  EXPENSE_UPDATED: { category: "EXPENSES", title: "Expense updated" },
  EXPENSE_CANCELLED: { category: "EXPENSES", title: "Expense cancelled" },
  CUSTOMER_PAYMENT_CREATED: { category: "PAYMENTS", title: "Customer payment received" },
  CUSTOMER_PAYMENT_RECEIVED: { category: "PAYMENTS", title: "Customer payment received" },
  CUSTOMER_PAYMENT_REVERSED: { category: "PAYMENTS", title: "Customer payment reversed" },
  VENDOR_PAYMENT_CREATED: { category: "PAYMENTS", title: "Vendor payment recorded" },
  VENDOR_PAYMENT_REVERSED: { category: "PAYMENTS", title: "Vendor payment reversed" },
  MATERIAL_ADJUSTMENT_CREATED: { category: "INVENTORY", title: "Material stock adjusted" },
  FINISHED_GOODS_ADJUSTMENT_CREATED: { category: "INVENTORY", title: "Finished stock adjusted" },
  DAMAGE_ENTRY_CREATED: { category: "INVENTORY", title: "Damaged bricks recorded" },
  LABOUR_WORK_CREATED: { category: "LABOUR", title: "Labour work recorded" },
  LABOUR_PAYMENT_CREATED: { category: "LABOUR", title: "Labour payment recorded" },
  PLANT_CREATED: { category: "PLANT", title: "Plant created" },
  PLANT_UPDATED: { category: "PLANT", title: "Plant updated" },
  PLANT_RESPONSIBLE_CHANGED: { category: "PLANT", title: "Responsible person changed" },
  STAFF_CREATED: { category: "STAFF", title: "Staff member created" },
  STAFF_ROLE_CHANGED: { category: "STAFF", title: "Staff role changed" },
  STAFF_PLANTS_CHANGED: { category: "STAFF", title: "Staff plant access changed" },
  STAFF_STATUS_CHANGED: { category: "STAFF", title: "Staff status changed" }
};

const categoriesForRole = (roleName: string): ActivityCategory[] => {
  if (roleName === "Supervisor") return ["PRODUCTION", "INVENTORY", "LABOUR", "PLANT"];
  if (roleName === "Accountant") return ["SALES", "PURCHASES", "EXPENSES", "PAYMENTS", "PLANT"];
  return ["PRODUCTION", "SALES", "PURCHASES", "EXPENSES", "PAYMENTS", "INVENTORY", "LABOUR", "PLANT", "STAFF"];
};

const startOfIndiaDate = (date: string) => new Date(`${date}T00:00:00+05:30`);
const endOfIndiaDate = (date: string) => new Date(`${date}T23:59:59.999+05:30`);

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

    const allowedActions = Object.entries(ACTIVITY_DEFINITIONS)
      .filter(([, definition]) => visibleCategories.includes(definition.category))
      .filter(([, definition]) => !input.category || definition.category === input.category)
      .map(([action]) => action);

    const page = Math.max(1, input.page ?? 1);
    const pageSize = Math.min(100, Math.max(1, input.pageSize ?? 30));

    const where: Prisma.AuditLogWhereInput = {
      tenantId: input.tenantId,
      plantId: { in: plantIds },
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
            plant: row.plant ? { id: row.plant.id, name: row.plant.name } : null,
            actor: row.user ? { id: row.user.id, name: row.user.fullName } : null,
            entityType: row.entityType,
            entityId: row.entityId
          }
        ];
      }),
      total,
      page,
      pageSize
    };
  }
}
