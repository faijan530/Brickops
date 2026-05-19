import { DispatchStatus, SalesLedgerType, SalesStatus } from "@prisma/client";
import { prisma } from "../../../core/prisma/client";

export class DispatchRepository {
  listUserPlants(tenantId: string, userId: string) {
    return prisma.userPlant.findMany({ where: { tenantId, userId }, select: { plantId: true } });
  }

  list(input: {
    tenantId: string;
    plantIds?: string[];
    dispatchStatus?: DispatchStatus;
    plantId?: string;
    saleId?: string;
    vehicleSearch?: string;
    driverSearch?: string;
    dispatchDateFrom?: string;
    dispatchDateTo?: string;
    page?: number;
    pageSize?: number;
  }) {
    const page = input.page ?? 1;
    const pageSize = input.pageSize ?? 50;
    const where = {
      tenantId: input.tenantId,
      ...(input.plantId ? { plantId: input.plantId } : {}),
      ...(input.plantIds && !input.plantId ? { plantId: { in: input.plantIds } } : {}),
      ...(input.dispatchStatus ? { dispatchStatus: input.dispatchStatus } : {}),
      ...(input.saleId ? { saleId: input.saleId } : {}),
      ...(input.vehicleSearch ? { vehicleNumber: { contains: input.vehicleSearch, mode: "insensitive" as const } } : {}),
      ...(input.driverSearch ? { driverName: { contains: input.driverSearch, mode: "insensitive" as const } } : {}),
      ...(input.dispatchDateFrom || input.dispatchDateTo
        ? {
            dispatchDate: {
              ...(input.dispatchDateFrom ? { gte: new Date(input.dispatchDateFrom) } : {}),
              ...(input.dispatchDateTo ? { lte: new Date(input.dispatchDateTo) } : {})
            }
          }
        : {})
    };

    return prisma.$transaction(async (tx) => {
      const [rows, total] = await Promise.all([
        tx.dispatch.findMany({
          where,
          include: { sale: true, deliveries: true, createdByUser: { select: { id: true, fullName: true, mobile: true } } },
          orderBy: [{ dispatchDate: "desc" }, { createdAt: "desc" }],
          skip: (page - 1) * pageSize,
          take: pageSize
        }),
        tx.dispatch.count({ where })
      ]);
      return { rows, total, page, pageSize };
    });
  }

  findById(tenantId: string, id: string) {
    return prisma.dispatch.findFirst({
      where: { tenantId, id },
      include: {
        sale: { include: { customer: true, items: true } },
        deliveries: { include: { deliveredByUser: { select: { id: true, fullName: true, mobile: true } } }, orderBy: { deliveredAt: "desc" } },
        createdByUser: { select: { id: true, fullName: true, mobile: true } }
      }
    });
  }

  async findPlantScopedById(input: { tenantId: string; dispatchId: string; plantIds?: string[] }) {
    return prisma.dispatch.findFirst({
      where: {
        tenantId: input.tenantId,
        id: input.dispatchId,
        ...(input.plantIds ? { plantId: { in: input.plantIds } } : {})
      },
      include: { sale: true }
    });
  }

  async findSaleById(tenantId: string, saleId: string) {
    return prisma.sale.findFirst({ where: { tenantId, id: saleId } });
  }

  async create(input: {
    tenantId: string;
    userId: string;
    saleId: string;
    vehicleNumber: string;
    driverName: string;
    driverPhone?: string;
    dispatchDate: Date;
    loadingNotes?: string;
    idempotencyKey: string;
    ipAddress?: string;
  }) {
    return prisma.$transaction(async (tx) => {
      const existing = await tx.dispatch.findFirst({ where: { tenantId: input.tenantId, idempotencyKey: input.idempotencyKey } });
      if (existing) return { dispatch: existing, reused: true };

      const sale = await tx.sale.findFirst({ where: { tenantId: input.tenantId, id: input.saleId } });
      if (!sale) throw new Error("Sale not found");
      if (sale.salesStatus !== SalesStatus.CONFIRMED && sale.salesStatus !== SalesStatus.DISPATCHED) {
        throw new Error(`Sale must be CONFIRMED before dispatch`);
      }

      const dispatch = await tx.dispatch.create({
        data: {
          tenantId: input.tenantId,
          saleId: sale.id,
          plantId: sale.plantId,
          vehicleNumber: input.vehicleNumber,
          driverName: input.driverName,
          driverPhone: input.driverPhone,
          dispatchDate: input.dispatchDate,
          loadingNotes: input.loadingNotes,
          idempotencyKey: input.idempotencyKey,
          createdBy: input.userId
        }
      });

      await tx.sale.update({ where: { id: sale.id }, data: { salesStatus: SalesStatus.DISPATCHED } });
      await tx.salesLedger.create({ data: { tenantId: input.tenantId, saleId: sale.id, ledgerType: SalesLedgerType.DISPATCH_CREATED, referenceType: "DISPATCH", referenceId: dispatch.id, createdBy: input.userId, notes: input.vehicleNumber } });
      await tx.auditLog.create({ data: { tenantId: input.tenantId, userId: input.userId, action: "DISPATCH_CREATED", entityType: "dispatch", entityId: dispatch.id, newValue: dispatch as never, ipAddress: input.ipAddress } });

      return { dispatch, reused: false };
    });
  }

  async updateStatus(input: {
    tenantId: string;
    dispatchId: string;
    dispatchStatus: DispatchStatus;
    userId: string;
    idempotencyKey: string;
    expectedStatusVersion?: number;
    ipAddress?: string;
  }) {
    return prisma.$transaction(async (tx) => {
      const dispatch = await tx.dispatch.findFirst({ where: { tenantId: input.tenantId, id: input.dispatchId }, include: { sale: true } });
      if (!dispatch) return null;
      const replay = await tx.auditLog.findFirst({
        where: {
          tenantId: input.tenantId,
          entityType: "dispatch",
          entityId: dispatch.id,
          action: "DISPATCH_STATUS_CHANGED",
          newValue: { path: ["idempotencyKey"], equals: input.idempotencyKey }
        }
      });
      if (replay) return dispatch;
      const allowed: Record<DispatchStatus, DispatchStatus[]> = {
        PENDING: [DispatchStatus.LOADING, DispatchStatus.IN_TRANSIT],
        LOADING: [DispatchStatus.IN_TRANSIT],
        IN_TRANSIT: [DispatchStatus.DELIVERED],
        DELIVERED: []
      };
      if (!allowed[dispatch.dispatchStatus].includes(input.dispatchStatus)) {
        throw new Error(`Invalid dispatch transition ${dispatch.dispatchStatus} -> ${input.dispatchStatus}`);
      }

      const updatedCount = await tx.dispatch.updateMany({
        where: {
          id: dispatch.id,
          tenantId: input.tenantId,
          dispatchStatus: dispatch.dispatchStatus
        },
        data: { dispatchStatus: input.dispatchStatus }
      });
      if (updatedCount.count !== 1) {
        throw new Error(`Invalid dispatch transition ${dispatch.dispatchStatus} -> ${input.dispatchStatus}`);
      }
      const updated = await tx.dispatch.findFirstOrThrow({ where: { tenantId: input.tenantId, id: dispatch.id } });
      if (input.dispatchStatus === DispatchStatus.DELIVERED) {
        await tx.sale.updateMany({ where: { id: dispatch.saleId, tenantId: input.tenantId, salesStatus: SalesStatus.DISPATCHED }, data: { salesStatus: SalesStatus.DELIVERED } });
      }

      await tx.auditLog.create({
        data: {
          tenantId: input.tenantId,
          userId: input.userId,
          action: "DISPATCH_STATUS_CHANGED",
          entityType: "dispatch",
          entityId: dispatch.id,
          oldValue: { status: dispatch.dispatchStatus } as never,
          newValue: { from: dispatch.dispatchStatus, to: input.dispatchStatus, idempotencyKey: input.idempotencyKey } as never,
          ipAddress: input.ipAddress
        }
      });
      return updated;
    });
  }
}
