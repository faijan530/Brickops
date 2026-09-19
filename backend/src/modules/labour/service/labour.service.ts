import { Prisma, LabourWorkType, LabourEntryMode, ExpensePaymentMethod } from "@prisma/client";
import { AppError } from "../../../core/exceptions/app-error";
import { businessNotificationHooks } from "../../notifications/service/business-notification-hooks";
import { LabourRepository } from "../repository/labour.repository";

export class LabourService {
  private readonly repo: LabourRepository;

  constructor(repo: LabourRepository = new LabourRepository()) {
    this.repo = repo;
  }

  private async checkPlantAccess(tenantId: string, userId: string, targetPlantId?: string): Promise<string[] | undefined> {
    const userPlants = await this.repo.listUserPlants(tenantId, userId);
    if (userPlants.length === 0) return undefined; // Admin/Owner with global access
    const allowedPlantIds = userPlants.map((p) => p.plantId);

    if (targetPlantId && !allowedPlantIds.includes(targetPlantId)) {
      throw new AppError("You are not authorized for this plant", 403, "PLANT_ACCESS_FORBIDDEN");
    }

    return allowedPlantIds;
  }

  async listLabours(input: {
    tenantId: string;
    userId: string;
    page: number;
    pageSize: number;
    plantId?: string;
    status?: string;
    search?: string;
  }) {
    const allowedPlantIds = await this.checkPlantAccess(input.tenantId, input.userId, input.plantId);
    return this.repo.listLabours({ ...input, allowedPlantIds });
  }

  async getLabourById(tenantId: string, userId: string, id: string) {
    const labour = await this.repo.findLabourById(tenantId, id);
    if (!labour) throw new AppError("Labourer not found", 404, "LABOUR_NOT_FOUND");
    await this.checkPlantAccess(tenantId, userId, labour.plantId);
    return labour;
  }

  async createLabour(input: {
    tenantId: string;
    userId: string;
    plantId: string;
    name: string;
    mobile?: string | null;
    defaultCategoryId?: string | null;
    defaultDailyRate?: number | null;
    openingBalance?: number;
    joiningDate?: string | null;
    address?: string | null;
    remarks?: string | null;
    ipAddress?: string;
  }) {
    await this.checkPlantAccess(input.tenantId, input.userId, input.plantId);

    if (input.defaultCategoryId) {
      const cat = await this.repo.findCategoryById(input.tenantId, input.defaultCategoryId);
      if (!cat) throw new AppError("Expense category not found", 404, "CATEGORY_NOT_FOUND");
    }

    return this.repo.createLabour({
      tenantId: input.tenantId,
      plantId: input.plantId,
      name: input.name,
      mobile: input.mobile,
      defaultCategoryId: input.defaultCategoryId,
      defaultDailyRate: input.defaultDailyRate !== undefined && input.defaultDailyRate !== null ? new Prisma.Decimal(input.defaultDailyRate) : null,
      openingBalance: new Prisma.Decimal(input.openingBalance || 0),
      joiningDate: input.joiningDate ? new Date(input.joiningDate) : null,
      address: input.address,
      remarks: input.remarks,
      userId: input.userId,
      ipAddress: input.ipAddress
    });
  }

  async updateLabour(input: {
    tenantId: string;
    userId: string;
    id: string;
    name?: string;
    mobile?: string | null;
    defaultCategoryId?: string | null;
    defaultDailyRate?: number | null;
    joiningDate?: string | null;
    address?: string | null;
    remarks?: string | null;
    status?: "ACTIVE" | "INACTIVE";
    ipAddress?: string;
  }) {
    const existing = await this.repo.findLabourById(input.tenantId, input.id);
    if (!existing) throw new AppError("Labourer not found", 404, "LABOUR_NOT_FOUND");
    await this.checkPlantAccess(input.tenantId, input.userId, existing.plantId);

    if (input.defaultCategoryId) {
      const cat = await this.repo.findCategoryById(input.tenantId, input.defaultCategoryId);
      if (!cat) throw new AppError("Expense category not found", 404, "CATEGORY_NOT_FOUND");
    }

    return this.repo.updateLabour({
      tenantId: input.tenantId,
      id: input.id,
      name: input.name,
      mobile: input.mobile,
      defaultCategoryId: input.defaultCategoryId,
      defaultDailyRate: input.defaultDailyRate !== undefined && input.defaultDailyRate !== null ? new Prisma.Decimal(input.defaultDailyRate) : undefined,
      joiningDate: input.joiningDate ? new Date(input.joiningDate) : undefined,
      address: input.address,
      remarks: input.remarks,
      status: input.status,
      userId: input.userId,
      ipAddress: input.ipAddress
    });
  }

  static calculateWorkAmount(workType: LabourWorkType, rate: number): number {
    switch (workType) {
      case "FULL_DAY":
        return rate;
      case "HALF_DAY":
        return Number((rate * 0.5).toFixed(2));
      case "QUARTER_DAY":
        return Number((rate * 0.25).toFixed(2));
      case "CUSTOM":
        return rate;
      default:
        return rate;
    }
  }

  async createWorkEntry(input: {
    tenantId: string;
    userId: string;
    plantId: string;
    labourId: string;
    productionId?: string;
    workDate: string;
    categoryId: string;
    entryMode?: LabourEntryMode;
    workType?: LabourWorkType;
    rate?: number;
    calculatedAmount?: number;
    finalAmount: number;
    remarks?: string | null;
    idempotencyKey?: string | null;
    ipAddress?: string;
  }) {
    await this.checkPlantAccess(input.tenantId, input.userId, input.plantId);

    const mode = input.entryMode || LabourEntryMode.DAY_WISE;
    const workType = input.workType || (mode === LabourEntryMode.CUSTOM_WORK ? LabourWorkType.CUSTOM : LabourWorkType.FULL_DAY);
    const rateVal = input.rate !== undefined ? input.rate : 0;
    const calcVal = input.calculatedAmount !== undefined ? input.calculatedAmount : (mode === LabourEntryMode.CUSTOM_WORK ? input.finalAmount : rateVal);

    return this.repo.createWorkEntry({
      tenantId: input.tenantId,
      plantId: input.plantId,
      labourId: input.labourId,
      productionId: input.productionId,
      workDate: new Date(input.workDate),
      categoryId: input.categoryId,
      entryMode: mode,
      workType,
      rate: new Prisma.Decimal(rateVal),
      calculatedAmount: new Prisma.Decimal(calcVal),
      finalAmount: new Prisma.Decimal(input.finalAmount),
      remarks: input.remarks,
      idempotencyKey: input.idempotencyKey,
      userId: input.userId,
      ipAddress: input.ipAddress
    });
  }

  async createBulkWorkEntries(input: {
    tenantId: string;
    userId: string;
    plantId: string;
    workDate: string;
    categoryId: string;
    entries: Array<{
      labourId: string;
      entryMode?: LabourEntryMode;
      workType?: LabourWorkType;
      rate?: number;
      calculatedAmount?: number;
      finalAmount: number;
      remarks?: string | null;
    }>;
    idempotencyKey?: string | null;
    ipAddress?: string;
  }) {
    await this.checkPlantAccess(input.tenantId, input.userId, input.plantId);

    const convertedEntries = input.entries.map((e) => {
      const mode = e.entryMode || LabourEntryMode.DAY_WISE;
      const workType = e.workType || (mode === LabourEntryMode.CUSTOM_WORK ? LabourWorkType.CUSTOM : LabourWorkType.FULL_DAY);
      const rateVal = e.rate !== undefined ? e.rate : 0;
      const calcVal = e.calculatedAmount !== undefined ? e.calculatedAmount : (mode === LabourEntryMode.CUSTOM_WORK ? e.finalAmount : rateVal);

      return {
        labourId: e.labourId,
        entryMode: mode,
        workType,
        rate: new Prisma.Decimal(rateVal),
        calculatedAmount: new Prisma.Decimal(calcVal),
        finalAmount: new Prisma.Decimal(e.finalAmount),
        remarks: e.remarks
      };
    });

    return this.repo.createBulkWorkEntries({
      tenantId: input.tenantId,
      plantId: input.plantId,
      workDate: new Date(input.workDate),
      categoryId: input.categoryId,
      entries: convertedEntries,
      idempotencyKey: input.idempotencyKey,
      userId: input.userId,
      ipAddress: input.ipAddress
    });
  }

  async reverseWorkEntry(input: {
    tenantId: string;
    userId: string;
    workEntryId: string;
    reason: string;
    ipAddress?: string;
  }) {
    const entry = await this.repo.findWorkEntryById(input.tenantId, input.workEntryId);
    if (!entry) throw new AppError("Labour work entry not found", 404, "WORK_ENTRY_NOT_FOUND");
    await this.checkPlantAccess(input.tenantId, input.userId, entry.plantId);
    return this.repo.reverseWorkEntry(input);
  }

  async listWorkEntries(input: {
    tenantId: string;
    userId: string;
    page: number;
    pageSize: number;
    plantId?: string;
    labourId?: string;
    productionId?: string;
    categoryId?: string;
    entryMode?: LabourEntryMode;
    fromDate?: string;
    toDate?: string;
  }) {
    const allowedPlantIds = await this.checkPlantAccess(input.tenantId, input.userId, input.plantId);
    return this.repo.listWorkEntries({ ...input, allowedPlantIds });
  }

  async createPayment(input: {
    tenantId: string;
    userId: string;
    plantId: string;
    labourId: string;
    paymentDate: string;
    amount: number;
    paymentMethod: ExpensePaymentMethod;
    cashierId?: string | null;
    remarks?: string | null;
    idempotencyKey?: string | null;
    ipAddress?: string;
  }) {
    await this.checkPlantAccess(input.tenantId, input.userId, input.plantId);

    const result = await this.repo.createPayment({
      tenantId: input.tenantId,
      plantId: input.plantId,
      labourId: input.labourId,
      paymentDate: new Date(input.paymentDate),
      amount: new Prisma.Decimal(input.amount),
      paymentMethod: input.paymentMethod,
      cashierId: input.cashierId,
      remarks: input.remarks,
      idempotencyKey: input.idempotencyKey,
      userId: input.userId,
      ipAddress: input.ipAddress
    });
    if (!result.reused) {
      await businessNotificationHooks.labourPaymentRecorded({
        tenantId: input.tenantId,
        actorUserId: input.userId,
        plantId: input.plantId,
        labourId: input.labourId,
        paymentId: result.payment.id,
        amount: Number(result.payment.amount)
      });
    }
    return result;
  }

  async reversePayment(input: {
    tenantId: string;
    userId: string;
    paymentId: string;
    reason: string;
    ipAddress?: string;
  }) {
    const payment = await this.repo.findPaymentById(input.tenantId, input.paymentId);
    if (!payment) throw new AppError("Labour payment not found", 404, "PAYMENT_NOT_FOUND");
    await this.checkPlantAccess(input.tenantId, input.userId, payment.plantId);
    const result = await this.repo.reversePayment(input);
    await businessNotificationHooks.labourPaymentReversed({
      tenantId: input.tenantId,
      actorUserId: input.userId,
      plantId: payment.plantId,
      labourId: payment.labourId,
      paymentId: payment.id
    });
    return result;
  }

  async listPayments(input: {
    tenantId: string;
    userId: string;
    page: number;
    pageSize: number;
    plantId?: string;
    labourId?: string;
    paymentMethod?: ExpensePaymentMethod;
    cashierId?: string;
    fromDate?: string;
    toDate?: string;
  }) {
    const allowedPlantIds = await this.checkPlantAccess(input.tenantId, input.userId, input.plantId);
    return this.repo.listPayments({ ...input, allowedPlantIds });
  }

  async getLedger(input: {
    tenantId: string;
    userId: string;
    labourId: string;
    page: number;
    pageSize: number;
    fromDate?: string;
    toDate?: string;
    entryType?: string;
  }) {
    const labour = await this.repo.findLabourById(input.tenantId, input.labourId);
    if (!labour) throw new AppError("Labourer not found", 404, "LABOUR_NOT_FOUND");
    await this.checkPlantAccess(input.tenantId, input.userId, labour.plantId);

    return this.repo.getLedger(input);
  }

  async getOverview(tenantId: string, userId: string, plantId?: string) {
    const allowedPlantIds = await this.checkPlantAccess(tenantId, userId, plantId);
    return this.repo.getOverview(tenantId, plantId, allowedPlantIds);
  }

  async getOutstandingReport(tenantId: string, userId: string, plantId?: string) {
    const allowedPlantIds = await this.checkPlantAccess(tenantId, userId, plantId);
    return this.repo.getOutstandingReport(tenantId, plantId, allowedPlantIds);
  }

  async getCategoryCostReport(tenantId: string, userId: string, plantId?: string, fromDate?: string, toDate?: string) {
    const allowedPlantIds = await this.checkPlantAccess(tenantId, userId, plantId);
    return this.repo.getCategoryCostReport(tenantId, plantId, fromDate, toDate, allowedPlantIds);
  }
}
