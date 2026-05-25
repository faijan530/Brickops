import { AppError } from "../../../core/exceptions/app-error";
import { AuditRepository } from "../../audit/repository/audit.repository";
import { ExpenseCategoryRepository } from "../repository/expense-category.repository";

export class ExpenseCategoryService {
  private readonly repo = new ExpenseCategoryRepository();
  private readonly auditRepository = new AuditRepository();

  async create(input: { tenantId: string; userId: string; name: string; description?: string; ipAddress?: string }) {
    try {
      const row = await this.repo.create(input.tenantId, { name: input.name, description: input.description });
      await this.auditRepository.createLog({ tenantId: input.tenantId, userId: input.userId, action: "EXPENSE_CATEGORY_CREATED", entityType: "expense_category", entityId: row.id, newValue: row, ipAddress: input.ipAddress });
      return row;
    } catch (error) {
      if (error instanceof Error && error.message.includes("tenantId_name")) throw new AppError("Expense category already exists", 409, "EXPENSE_CATEGORY_DUPLICATE");
      throw error;
    }
  }

  list(tenantId: string) { return this.repo.list(tenantId); }

  async update(input: { tenantId: string; userId: string; id: string; updates: Partial<{ name: string; description: string | null; status: "ACTIVE" | "INACTIVE" }>; ipAddress?: string }) {
    const old = await this.repo.findById(input.tenantId, input.id);
    if (!old) throw new AppError("Expense category not found", 404, "EXPENSE_CATEGORY_NOT_FOUND");
    try {
      const result = await this.repo.update(input.tenantId, input.id, input.updates);
      if (!result.count) throw new AppError("Expense category not found", 404, "EXPENSE_CATEGORY_NOT_FOUND");
      await this.auditRepository.createLog({ tenantId: input.tenantId, userId: input.userId, action: input.updates.status === "INACTIVE" ? "EXPENSE_CATEGORY_DISABLED" : "EXPENSE_CATEGORY_UPDATED", entityType: "expense_category", entityId: input.id, oldValue: old, newValue: input.updates, ipAddress: input.ipAddress });
    } catch (error) {
      if (error instanceof Error && error.message.includes("tenantId_name")) throw new AppError("Expense category already exists", 409, "EXPENSE_CATEGORY_DUPLICATE");
      throw error;
    }
  }

  async remove(input: { tenantId: string; userId: string; id: string; ipAddress?: string }) {
    const old = await this.repo.findById(input.tenantId, input.id);
    if (!old) throw new AppError("Expense category not found", 404, "EXPENSE_CATEGORY_NOT_FOUND");
    const result = await this.repo.softDelete(input.tenantId, input.id);
    if (!result.count) throw new AppError("Expense category not found", 404, "EXPENSE_CATEGORY_NOT_FOUND");
    await this.auditRepository.createLog({ tenantId: input.tenantId, userId: input.userId, action: "EXPENSE_CATEGORY_DELETED", entityType: "expense_category", entityId: input.id, oldValue: old, ipAddress: input.ipAddress });
  }
}
