import { prisma } from "../../../core/prisma/client";

export class ReportsRepository {
  private plantFilter(input: { plantId?: string; plantIds?: string[] }) {
    if (input.plantId) return { plantId: input.plantId };
    if (input.plantIds && input.plantIds.length > 0) return { plantId: { in: input.plantIds } };
    return {};
  }

  production(input: { tenantId: string; plantId?: string; plantIds?: string[]; from: Date; to: Date; page: number; pageSize: number }) {
    return prisma.production.findMany({
      where: { tenantId: input.tenantId, ...this.plantFilter(input), productionDate: { gte: input.from, lte: input.to } },
      select: {
        id: true,
        productionDate: true,
        shift: true,
        quantityProduced: true,
        recipeId: true,
        recipeName: true,
        recipeVersion: true,
        plant: { select: { id: true, name: true } },
        brickSize: { select: { id: true, name: true } },
        materialConsumptions: {
          select: {
            material: { select: { id: true, name: true } },
            unit: { select: { id: true, code: true } },
            quantityConsumed: true,
            calculatedQuantity: true,
            isOverridden: true,
            overrideReason: true
          },
          orderBy: { material: { name: "asc" } }
        },
        labourEntries: { select: { id: true, labourGroupName: true, workerCount: true, wageAmount: true } },
        costSnapshot: { select: { totalMaterialCost: true, costPerBrick: true } }
      },
      orderBy: [{ productionDate: "desc" }, { id: "desc" }],
      skip: (input.page - 1) * input.pageSize,
      take: input.pageSize
    });
  }

  productionCount(input: { tenantId: string; plantId?: string; plantIds?: string[]; from: Date; to: Date }) {
    return prisma.production.count({
      where: { tenantId: input.tenantId, ...this.plantFilter(input), productionDate: { gte: input.from, lte: input.to } }
    });
  }

  inventoryRaw(input: { tenantId: string; plantId?: string; plantIds?: string[]; page?: number; pageSize?: number }) {
    return prisma.materialStock.findMany({
      where: { tenantId: input.tenantId, ...this.plantFilter(input) },
      include: { plant: { select: { id: true, name: true } }, material: { select: { id: true, name: true } }, unit: { select: { code: true } } },
      orderBy: [{ plant: { name: "asc" } }, { material: { name: "asc" } }],
      ...(input.page && input.pageSize ? { skip: (input.page - 1) * input.pageSize, take: input.pageSize } : {})
    });
  }

  inventoryRawCount(input: { tenantId: string; plantId?: string; plantIds?: string[] }) {
    return prisma.materialStock.count({ where: { tenantId: input.tenantId, ...this.plantFilter(input) } });
  }

  inventoryFinished(input: { tenantId: string; plantId?: string; plantIds?: string[]; page?: number; pageSize?: number }) {
    return prisma.finishedGoodsStock.findMany({
      where: { tenantId: input.tenantId, ...this.plantFilter(input) },
      include: { plant: { select: { id: true, name: true } }, brickSize: { select: { id: true, name: true } } },
      orderBy: [{ plant: { name: "asc" } }, { brickSize: { name: "asc" } }],
      ...(input.page && input.pageSize ? { skip: (input.page - 1) * input.pageSize, take: input.pageSize } : {})
    });
  }

  inventoryFinishedCount(input: { tenantId: string; plantId?: string; plantIds?: string[] }) {
    return prisma.finishedGoodsStock.count({ where: { tenantId: input.tenantId, ...this.plantFilter(input) } });
  }

  sales(input: { tenantId: string; plantId?: string; plantIds?: string[]; from: Date; to: Date; page: number; pageSize: number }) {
    return prisma.sale.findMany({
      where: { tenantId: input.tenantId, ...this.plantFilter(input), salesDate: { gte: input.from, lte: input.to } },
      select: {
        id: true,
        invoiceNumber: true,
        salesDate: true,
        totalAmount: true,
        paidAmount: true,
        dueAmount: true,
        paymentStatus: true,
        plant: { select: { id: true, name: true } },
        customer: { select: { id: true, name: true } }
      },
      orderBy: [{ salesDate: "desc" }, { id: "desc" }],
      skip: (input.page - 1) * input.pageSize,
      take: input.pageSize
    });
  }

  salesCount(input: { tenantId: string; plantId?: string; plantIds?: string[]; from: Date; to: Date }) {
    return prisma.sale.count({ where: { tenantId: input.tenantId, ...this.plantFilter(input), salesDate: { gte: input.from, lte: input.to } } });
  }

  financialSummary(tenantId: string) {
    return Promise.all([
      prisma.customerAccountSummary.aggregate({ where: { tenantId }, _sum: { currentOutstanding: true } }),
      prisma.vendorAccountSummary.aggregate({ where: { tenantId }, _sum: { currentOutstanding: true } }),
      prisma.customerPayment.aggregate({ where: { tenantId, status: "ACTIVE" }, _sum: { amount: true } }),
      prisma.vendorPayment.aggregate({ where: { tenantId }, _sum: { amount: true } })
    ]);
  }

  expenses(input: { tenantId: string; plantId?: string; plantIds?: string[]; from: Date; to: Date; page: number; pageSize: number }) {
    return prisma.expense.findMany({
      where: {
        tenantId: input.tenantId,
        ...this.plantFilter(input),
        status: "ACTIVE",
        expenseDate: { gte: input.from, lte: input.to }
      },
      select: {
        id: true,
        expenseDate: true,
        amount: true,
        category: { select: { id: true, name: true } },
        plant: { select: { id: true, name: true } }
      },
      orderBy: [{ expenseDate: "desc" }, { id: "desc" }],
      skip: (input.page - 1) * input.pageSize,
      take: input.pageSize
    });
  }

  expensesCount(input: { tenantId: string; plantId?: string; plantIds?: string[]; from: Date; to: Date }) {
    return prisma.expense.count({
      where: {
        tenantId: input.tenantId,
        ...this.plantFilter(input),
        status: "ACTIVE",
        expenseDate: { gte: input.from, lte: input.to }
      }
    });
  }
}
