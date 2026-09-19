import { Prisma, CashierLedgerTransactionType } from "@prisma/client";
import { AppError } from "../../../core/exceptions/app-error";
import {
  CashierRepository,
  CashierFundingSourceType
} from "../repository/cashier.repository";
import { AuditRepository } from "../../audit/repository/audit.repository";
import { businessNotificationHooks } from "../../notifications/service/business-notification-hooks";
import {
  assertOperationalPlantAccess,
  resolveOperationalPlantScope
} from "../../../shared/security/plant-scope";

export class CashierService {
  private readonly repo = new CashierRepository();
  private readonly auditRepo = new AuditRepository();

  private getPlantScope(tenantId: string, userId: string) {
    return resolveOperationalPlantScope(tenantId, userId);
  }

  private ensurePlantAccess(
    scope: Awaited<ReturnType<typeof resolveOperationalPlantScope>>,
    plantId: string
  ) {
    assertOperationalPlantAccess(
      scope,
      plantId,
      "You are not authorized to perform actions for this plant"
    );
  }

  async create(
    tenantId: string,
    userId: string,
    input: {
      userId: string;
      plantId: string;
      openingBalance: number;
      isActive?: boolean;
      ipAddress?: string;
    }
  ) {
    const plantScope = await this.getPlantScope(tenantId, userId);
    this.ensurePlantAccess(plantScope, input.plantId);

    const [targetUser, plant] = await Promise.all([
      this.repo.findUser(tenantId, input.userId),
      this.repo.findPlant(tenantId, input.plantId)
    ]);

    if (!targetUser) throw new AppError("Linked user not found or inactive", 404, "USER_NOT_FOUND");
    if (!plant) throw new AppError("Plant not found or inactive", 404, "PLANT_NOT_FOUND");

    const cashier = await this.repo.create({
      tenantId,
      plantId: input.plantId,
      userId: input.userId,
      openingBalance: new Prisma.Decimal(input.openingBalance),
      isActive: input.isActive ?? true,
      createdBy: userId
    });

    await this.auditRepo.createLog({
      tenantId,
      userId,
      action: "CASHIER_CREATED",
      entityType: "cashier",
      entityId: cashier.id,
      ipAddress: input.ipAddress,
      newValue: {
        id: cashier.id,
        plantId: cashier.plantId,
        userId: cashier.userId,
        openingBalance: cashier.openingBalance.toString(),
        isActive: cashier.isActive
      }
    });

    if (cashier.openingBalance.greaterThan(0)) {
      await this.auditRepo.createLog({
        tenantId,
        userId,
        action: "CASHIER_PAYMENT_CREDIT_POSTED",
        entityType: "cashier_ledger",
        entityId: cashier.id,
        ipAddress: input.ipAddress,
        newValue: {
          cashierId: cashier.id,
          amount: cashier.openingBalance.toString(),
          transactionType: "OPENING_BALANCE",
          referenceType: "OPENING_BALANCE"
        }
      });
    }

    return cashier;
  }

  async update(
    tenantId: string,
    userId: string,
    cashierId: string,
    input: {
      isActive?: boolean;
      ipAddress?: string;
    }
  ) {
    const cashier = await this.repo.findById(tenantId, cashierId);
    if (!cashier) throw new AppError("Cashier not found", 404, "CASHIER_NOT_FOUND");

    const plantScope = await this.getPlantScope(tenantId, userId);
    this.ensurePlantAccess(plantScope, cashier.plantId);

    if (input.isActive !== undefined) {
      await this.repo.update(tenantId, cashierId, input.isActive);

      await this.auditRepo.createLog({
        tenantId,
        userId,
        action: input.isActive ? "CASHIER_ACTIVATED" : "CASHIER_DEACTIVATED",
        entityType: "cashier",
        entityId: cashier.id,
        ipAddress: input.ipAddress,
        newValue: { isActive: input.isActive }
      });
    }

    return this.repo.findById(tenantId, cashierId);
  }

  async list(tenantId: string, userId: string, plantId?: string) {
    const plantScope = await this.getPlantScope(tenantId, userId);
    if (plantId) {
      this.ensurePlantAccess(plantScope, plantId);
      return this.repo.list(tenantId, plantId);
    }

    if (plantScope.allPlants) return this.repo.list(tenantId);
    if (plantScope.plantIds.length === 0) return [];

    const allList = await this.repo.list(tenantId);
    return allList.filter((row) => plantScope.plantIds.includes(row.plantId));
  }

  async getSummary(tenantId: string, userId: string, cashierId: string) {
    const cashier = await this.repo.findById(tenantId, cashierId);
    if (!cashier) throw new AppError("Cashier not found", 404, "CASHIER_NOT_FOUND");

    const plantScope = await this.getPlantScope(tenantId, userId);
    this.ensurePlantAccess(plantScope, cashier.plantId);

    return this.repo.getSummary(tenantId, cashierId);
  }

  async getLedger(
    tenantId: string,
    userId: string,
    cashierId: string,
    query: {
      transactionType?: CashierLedgerTransactionType;
      dateFrom?: string;
      dateTo?: string;
      search?: string;
      page?: number;
      pageSize?: number;
    }
  ) {
    const cashier = await this.repo.findById(tenantId, cashierId);
    if (!cashier) throw new AppError("Cashier not found", 404, "CASHIER_NOT_FOUND");

    const plantScope = await this.getPlantScope(tenantId, userId);
    this.ensurePlantAccess(plantScope, cashier.plantId);

    return this.repo.getLedger(tenantId, cashierId, query.page, query.pageSize, {
      transactionType: query.transactionType,
      dateFrom: query.dateFrom ? new Date(query.dateFrom) : undefined,
      dateTo: query.dateTo ? new Date(query.dateTo) : undefined,
      search: query.search
    });
  }

  async listUsers(tenantId: string, userId: string, plantId?: string) {
    const plantScope = await this.getPlantScope(tenantId, userId);
    if (plantId) this.ensurePlantAccess(plantScope, plantId);
    if (!plantScope.allPlants && plantScope.plantIds.length === 0) return [];

    const users = await prisma.user.findMany({
      where: {
        tenantId,
        deletedAt: null,
        status: "ACTIVE",
        ...(plantId
          ? {
              memberships: {
                some: { plantId, isActive: true }
              },
              cashiersUser: {
                none: { plantId, isActive: true }
              }
            }
          : !plantScope.allPlants
            ? {
                memberships: {
                  some: { plantId: { in: plantScope.plantIds }, isActive: true }
                }
              }
            : {})
      },
      select: {
        id: true,
        fullName: true,
        email: true,
        mobile: true,
        role: { select: { name: true } },
        memberships: {
          where: { isActive: true },
          select: {
            plant: { select: { name: true } }
          }
        }
      },
      orderBy: { fullName: "asc" }
    });

    return users.map((user) => ({
      id: user.id,
      fullName: user.fullName,
      email: user.email,
      mobile: user.mobile,
      roleName: user.role.name,
      plants: user.memberships.map((m) => m.plant.name)
    }));
  }

  async addFunds(
    tenantId: string,
    userId: string,
    cashierId: string,
    input: {
      sourceType: CashierFundingSourceType;
      sourceName: string;
      amount: number;
      transactionDate: string;
      referenceNumber?: string;
      remarks?: string;
      idempotencyKey: string;
      ipAddress?: string;
    }
  ) {
    const cashier = await this.repo.findById(tenantId, cashierId);
    if (!cashier) throw new AppError("Cashier not found", 404, "CASHIER_NOT_FOUND");
    if (!cashier.isActive) throw new AppError("Cashier is inactive", 400, "CASHIER_INACTIVE");

    const plantScope = await this.getPlantScope(tenantId, userId);
    this.ensurePlantAccess(plantScope, cashier.plantId);

    const amount = new Prisma.Decimal(input.amount);
    const transactionDate = new Date(input.transactionDate);
    const result = await this.repo.createFunding({
      tenantId,
      cashierId,
      sourceType: input.sourceType,
      sourceName: input.sourceName.trim(),
      amount,
      transactionDate,
      referenceNumber: input.referenceNumber?.trim() || undefined,
      remarks: input.remarks?.trim() || undefined,
      idempotencyKey: input.idempotencyKey,
      createdBy: userId
    });

    if (!result.duplicate) {
      await this.auditRepo.createLog({
        tenantId,
        userId,
        plantId: cashier.plantId,
        action: "CASHIER_FUNDS_ADDED",
        entityType: "cashier_ledger",
        entityId: result.ledger.id,
        ipAddress: input.ipAddress,
        newValue: {
          cashierId,
          plantId: cashier.plantId,
          sourceType: input.sourceType,
          sourceName: input.sourceName.trim(),
          amount: amount.toString(),
          transactionDate: transactionDate.toISOString(),
          referenceNumber: input.referenceNumber?.trim() || null,
          remarks: input.remarks?.trim() || null,
          referenceType: result.ledger.referenceType
        }
      });
    }

    return {
      id: result.ledger.id,
      ledgerId: result.ledger.id,
      cashierId,
      sourceType: input.sourceType,
      sourceName: input.sourceName.trim(),
      amount: result.ledger.creditAmount.toString(),
      transactionDate: result.ledger.transactionDate.toISOString(),
      referenceNumber: input.referenceNumber?.trim() || null,
      remarks: input.remarks?.trim() || null,
      duplicate: result.duplicate
    };
  }

  async recordHandover(
    tenantId: string,
    userId: string,
    input: {
      cashierId: string;
      amount: number;
      receivedByUserId: string;
      handoverDate: string;
      remarks?: string;
      ipAddress?: string;
    }
  ) {
    const cashier = await this.repo.findById(tenantId, input.cashierId);
    if (!cashier) throw new AppError("Cashier not found", 404, "CASHIER_NOT_FOUND");

    const plantScope = await this.getPlantScope(tenantId, userId);
    this.ensurePlantAccess(plantScope, cashier.plantId);

    const receivedByUser = await this.repo.findUser(tenantId, input.receivedByUserId);
    if (!receivedByUser) throw new AppError("Received by user not found or inactive", 404, "USER_NOT_FOUND");

    const result = await this.repo.createHandover({
      tenantId,
      cashierId: input.cashierId,
      amount: new Prisma.Decimal(input.amount),
      receivedByUserId: input.receivedByUserId,
      handoverDate: new Date(input.handoverDate),
      remarks: input.remarks,
      createdBy: userId
    });

    await this.auditRepo.createLog({
      tenantId,
      userId,
      action: "CASHIER_EXPENSE_DEBIT_POSTED",
      entityType: "cashier_ledger",
      entityId: cashier.id,
      ipAddress: input.ipAddress,
      newValue: {
        cashierId: cashier.id,
        amount: input.amount.toString(),
        transactionType: "MANUAL_DEBIT",
        referenceType: "CASH_HANDOVER",
        referenceId: result.handover.id
      }
    });

    await businessNotificationHooks.cashHandoverRecorded({
      tenantId,
      actorUserId: userId,
      plantId: cashier.plantId,
      handoverId: result.handover.id,
      receivedByUserId: input.receivedByUserId,
      amount: input.amount
    });

    return result.handover;
  }
}

// Import prisma for userPlant query in service
import { prisma } from "../../../core/prisma/client";
