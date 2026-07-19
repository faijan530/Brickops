import { ExpensePaymentMethod, ExpenseStatus } from "@prisma/client";
import { AppError } from "../../../core/exceptions/app-error";
import { ExpenseRepository } from "../repository/expense.repository";

export class ExpenseService {
  private readonly repo = new ExpenseRepository();

  private ensurePlantAccess(userPlants: Array<{ plantId: string }>, plantId: string) {
    if (userPlants.length > 0 && !userPlants.some((row) => row.plantId === plantId)) {
      throw new AppError("You are not authorized to access expenses for this plant", 403, "PLANT_ACCESS_FORBIDDEN");
    }
  }

  async create(input: {
    tenantId: string;
    userId: string;
    plantId: string;
    categoryId: string;
    amount: number;
    expenseDate: string;
    paymentMethod?: ExpensePaymentMethod;
    paymentTimestamp?: string;
    paymentNotes?: string;
    notes?: string;
    paidByUserId?: string;
    idempotencyKey: string;
    ipAddress?: string;
    cashierId?: string;
  }) {
    const [plant, category, userPlants, paidByUser] = await Promise.all([
      this.repo.findPlant(input.tenantId, input.plantId),
      this.repo.findCategory(input.tenantId, input.categoryId),
      this.repo.listUserPlants(input.tenantId, input.userId),
      input.paidByUserId ? this.repo.findUser(input.tenantId, input.paidByUserId) : Promise.resolve(null)
    ]);

    if (!plant) throw new AppError("Plant not found or inactive", 404, "PLANT_NOT_FOUND");
    if (!category) throw new AppError("Expense category not found or inactive", 404, "EXPENSE_CATEGORY_NOT_FOUND");
    if (input.paidByUserId && !paidByUser) throw new AppError("Paid by user not found or inactive", 404, "EXPENSE_PAID_BY_USER_NOT_FOUND");
    this.ensurePlantAccess(userPlants, input.plantId);

    return this.repo.create({
      ...input,
      expenseDate: new Date(input.expenseDate),
      paymentTimestamp: input.paymentTimestamp ? new Date(input.paymentTimestamp) : undefined
    });
  }

  async list(input: {
    tenantId: string;
    userId: string;
    plantId?: string;
    categoryId?: string;
    paymentMethod?: ExpensePaymentMethod;
    status?: ExpenseStatus;
    expenseDateFrom?: string;
    expenseDateTo?: string;
    search?: string;
    page?: number;
    pageSize?: number;
  }) {
    const userPlants = await this.repo.listUserPlants(input.tenantId, input.userId);
    if (input.plantId) this.ensurePlantAccess(userPlants, input.plantId);
    const plantIds = userPlants.length > 0 ? userPlants.map((row) => row.plantId) : undefined;
    return this.repo.list({ ...input, plantIds });
  }

  async getById(tenantId: string, userId: string, expenseId: string) {
    const expense = await this.repo.findById(tenantId, expenseId);
    if (!expense) throw new AppError("Expense not found", 404, "EXPENSE_NOT_FOUND");
    const userPlants = await this.repo.listUserPlants(tenantId, userId);
    this.ensurePlantAccess(userPlants, expense.plantId);
    return expense;
  }

  async update(input: {
    tenantId: string;
    userId: string;
    expenseId: string;
    updates: {
      categoryId?: string;
      amount?: number;
      expenseDate?: string;
      paymentMethod?: ExpensePaymentMethod | null;
      paymentTimestamp?: string | null;
      paymentNotes?: string | null;
      notes?: string | null;
      paidByUserId?: string | null;
      status?: ExpenseStatus;
    };
    idempotencyKey: string;
    ipAddress?: string;
  }) {
    const existing = await this.repo.findById(input.tenantId, input.expenseId);
    if (!existing) throw new AppError("Expense not found", 404, "EXPENSE_NOT_FOUND");
    const userPlants = await this.repo.listUserPlants(input.tenantId, input.userId);
    this.ensurePlantAccess(userPlants, existing.plantId);

    if (input.updates.categoryId) {
      const category = await this.repo.findCategory(input.tenantId, input.updates.categoryId);
      if (!category) throw new AppError("Expense category not found or inactive", 404, "EXPENSE_CATEGORY_NOT_FOUND");
    }
    if (input.updates.paidByUserId) {
      const paidByUser = await this.repo.findUser(input.tenantId, input.updates.paidByUserId);
      if (!paidByUser) throw new AppError("Paid by user not found or inactive", 404, "EXPENSE_PAID_BY_USER_NOT_FOUND");
    }

    try {
      const result = await this.repo.update({
        ...input,
        updates: {
          ...input.updates,
          expenseDate: input.updates.expenseDate ? new Date(input.updates.expenseDate) : undefined,
          paymentTimestamp:
            input.updates.paymentTimestamp === undefined
              ? undefined
              : input.updates.paymentTimestamp === null
              ? null
              : new Date(input.updates.paymentTimestamp)
        }
      });
      if (!result) throw new AppError("Expense not found", 404, "EXPENSE_NOT_FOUND");
      return result;
    } catch (error: any) {
      if (error.message?.includes("Expense update restricted")) {
        throw new AppError("Financial fields (amount/date) cannot be updated for cashier-linked expenses. Please cancel and recreate the expense.", 400, "EXPENSE_UPDATE_RESTRICTED");
      }
      if (error.message?.includes("Cancelled expenses cannot be updated")) throw new AppError("Cancelled expenses cannot be updated", 409, "EXPENSE_ALREADY_CANCELLED");
      if (error.message?.includes("Stale expense cancellation request")) throw new AppError("Stale expense cancellation request", 409, "EXPENSE_CANCEL_STALE");
      throw error;
    }
  }

  async recent(input: { tenantId: string; userId: string; plantId?: string; take?: number }) {
    const userPlants = await this.repo.listUserPlants(input.tenantId, input.userId);
    if (input.plantId) this.ensurePlantAccess(userPlants, input.plantId);
    const plantIds = userPlants.length > 0 ? userPlants.map((row) => row.plantId) : undefined;
    return this.repo.recent({ tenantId: input.tenantId, plantId: input.plantId, plantIds, take: input.take });
  }
}
