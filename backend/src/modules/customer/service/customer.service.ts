import { AppError } from "../../../core/exceptions/app-error";
import { prisma } from "../../../core/prisma/client";
import { CustomerRepository } from "../repository/customer.repository";
import { Prisma } from "@prisma/client";
import { createHash } from "node:crypto";

const duplicateFieldFromPrisma = (error: unknown): string | null => {
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
    const target = error.meta?.target;
    if (Array.isArray(target)) {
      if (target.includes("mobile")) return "mobile";
      if (target.includes("gstin")) return "gstin";
    }
  }
  return null;
};

export class CustomerService {
  private readonly repo = new CustomerRepository();
  private hash(value: unknown) {
    return createHash("sha256").update(JSON.stringify(value)).digest("hex");
  }

  async create(input: {
    tenantId: string;
    userId: string;
    name: string;
    mobile?: string;
    gstin?: string;
    address?: string;
    district?: string;
    state?: string;
    deliveryNotes?: string;
    transportNotes?: string;
    creditLimit?: number;
    notes?: string;
    idempotencyKey?: string;
    ipAddress?: string;
    openingBalance?: {
      amount: number;
      balanceType: "CUSTOMER_OWES" | "ADVANCE";
      asOfDate?: string;
      remarks?: string;
    };
  }) {
    try {
      return await prisma.$transaction(async (tx) => {
        const requestHash = this.hash({
          name: input.name,
          mobile: input.mobile,
          gstin: input.gstin,
          address: input.address,
          district: input.district,
          state: input.state,
          deliveryNotes: input.deliveryNotes,
          transportNotes: input.transportNotes,
          creditLimit: input.creditLimit,
          notes: input.notes
        });

        if (input.idempotencyKey) {
          const existingIdem = await tx.customerProfileIdempotency.findFirst({
            where: { tenantId: input.tenantId, idempotencyKey: input.idempotencyKey, operation: "CREATE" }
          });
          if (existingIdem?.customerId) {
            const existingCustomer = await tx.customer.findFirst({ where: { tenantId: input.tenantId, id: existingIdem.customerId, deletedAt: null } });
            if (existingCustomer) return existingCustomer;
          }
        }

        const row = await tx.customer.create({ data: { tenantId: input.tenantId, name: input.name, mobile: input.mobile, gstin: input.gstin, address: input.address, district: input.district, state: input.state, deliveryNotes: input.deliveryNotes, transportNotes: input.transportNotes, creditLimit: typeof input.creditLimit === "number" ? new Prisma.Decimal(input.creditLimit) : undefined, notes: input.notes } });

        if (input.openingBalance && input.openingBalance.amount > 0) {
          const amount = new Prisma.Decimal(input.openingBalance.amount);
          const isOwes = input.openingBalance.balanceType === "CUSTOMER_OWES";
          const currentOutstanding = isOwes ? amount : new Prisma.Decimal(0);
          const availableAdvance = isOwes ? new Prisma.Decimal(0) : amount;

          await tx.customerAccountSummary.create({
            data: {
              tenantId: input.tenantId,
              customerId: row.id,
              totalSales: new Prisma.Decimal(0),
              totalReceived: new Prisma.Decimal(0),
              currentOutstanding,
              availableAdvance
            }
          });

          await tx.customerLedger.create({
            data: {
              tenantId: input.tenantId,
              customerId: row.id,
              createdBy: input.userId,
              referenceType: "OPENING_BALANCE",
              referenceId: row.id,
              entryType: "OPENING_BALANCE",
              debit: isOwes ? amount : new Prisma.Decimal(0),
              credit: isOwes ? new Prisma.Decimal(0) : amount,
              balanceAfter: currentOutstanding,
              notes: input.openingBalance.remarks ?? (isOwes ? "Opening Receivable" : "Opening Advance")
            }
          });
        }

        await tx.auditLog.create({ data: { tenantId: input.tenantId, userId: input.userId, action: "MASTER_CREATED", entityType: "customer", entityId: row.id, newValue: row as never, ipAddress: input.ipAddress } });
        if (input.idempotencyKey) {
          await tx.customerProfileIdempotency.create({
            data: {
              tenantId: input.tenantId,
              customerId: row.id,
              idempotencyKey: input.idempotencyKey,
              operation: "CREATE",
              requestHash,
              createdBy: input.userId
            }
          });
        }
        return row;
      });
    } catch (error) {
      const duplicateField = duplicateFieldFromPrisma(error);
      if (duplicateField === "mobile") throw new AppError("Customer mobile number already exists", 409, "CUSTOMER_DUPLICATE_MOBILE");
      if (duplicateField === "gstin") throw new AppError("Customer GSTIN already exists", 409, "CUSTOMER_DUPLICATE_GSTIN");
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002" && Array.isArray(error.meta?.target) && error.meta.target.includes("name")) {
        throw new AppError("Customer name already exists", 409, "CUSTOMER_DUPLICATE_NAME");
      }
      throw error;
    }
  }

  async getById(tenantId: string, id: string) {
    const row = await this.repo.findById(tenantId, id);
    if (!row) throw new AppError("Customer not found", 404, "CUSTOMER_NOT_FOUND");
    return row;
  }

  list(tenantId: string, filters: { search?: string; status?: "ACTIVE" | "INACTIVE" | "ALL" }, page?: number, pageSize?: number) { return this.repo.list(tenantId, filters, page, pageSize); }

  async update(input: { tenantId: string; userId: string; id: string; updates: Partial<{ name: string; mobile: string | null; gstin: string | null; address: string | null; district: string | null; state: string | null; deliveryNotes: string | null; transportNotes: string | null; creditLimit: number | null; notes: string | null; status: "ACTIVE" | "INACTIVE"; idempotencyKey?: string }>; ipAddress?: string }) {
    const old = await this.repo.findById(input.tenantId, input.id);
    if (!old) throw new AppError("Customer not found", 404, "CUSTOMER_NOT_FOUND");
    try {
      await prisma.$transaction(async (tx) => {
        const idemKey = input.updates.idempotencyKey;
        const updatePayload = { ...input.updates };
        delete updatePayload.idempotencyKey;
        const requestHash = this.hash(updatePayload);

        if (idemKey) {
          const existingIdem = await tx.customerProfileIdempotency.findFirst({ where: { tenantId: input.tenantId, idempotencyKey: idemKey, operation: "UPDATE", customerId: input.id } });
          if (existingIdem && existingIdem.requestHash === requestHash) return;
        }

        const updates = { ...updatePayload } as Partial<{ name: string; mobile: string | null; gstin: string | null; address: string | null; district: string | null; state: string | null; deliveryNotes: string | null; transportNotes: string | null; creditLimit: Prisma.Decimal | null; notes: string | null; status: "ACTIVE" | "INACTIVE" }>;
        if (typeof updatePayload.creditLimit === "number") updates.creditLimit = new Prisma.Decimal(updatePayload.creditLimit);
        const result = await tx.customer.updateMany({ where: { tenantId: input.tenantId, id: input.id, deletedAt: null }, data: updates });
        if (!result.count) throw new AppError("Customer not found", 404, "CUSTOMER_NOT_FOUND");

        await tx.auditLog.create({ data: { tenantId: input.tenantId, userId: input.userId, action: updatePayload.status === "INACTIVE" ? "MASTER_DISABLED" : "MASTER_UPDATED", entityType: "customer", entityId: input.id, oldValue: old as never, newValue: updatePayload as never, ipAddress: input.ipAddress } });

        if (idemKey) {
          await tx.customerProfileIdempotency.create({ data: { tenantId: input.tenantId, customerId: input.id, idempotencyKey: idemKey, operation: "UPDATE", requestHash, createdBy: input.userId } });
        }
      });
    } catch (error) {
      const duplicateField = duplicateFieldFromPrisma(error);
      if (duplicateField === "mobile") throw new AppError("Customer mobile number already exists", 409, "CUSTOMER_DUPLICATE_MOBILE");
      if (duplicateField === "gstin") throw new AppError("Customer GSTIN already exists", 409, "CUSTOMER_DUPLICATE_GSTIN");
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002" && Array.isArray(error.meta?.target) && error.meta.target.includes("name")) {
        throw new AppError("Customer name already exists", 409, "CUSTOMER_DUPLICATE_NAME");
      }
      throw error;
    }
  }

  async remove(input: { tenantId: string; userId: string; id: string; ipAddress?: string }) {
    const old = await this.repo.findById(input.tenantId, input.id);
    if (!old) throw new AppError("Customer not found", 404, "CUSTOMER_NOT_FOUND");
    await prisma.$transaction(async (tx) => {
      const result = await tx.customer.updateMany({ where: { tenantId: input.tenantId, id: input.id, deletedAt: null }, data: { status: "INACTIVE" } });
      if (!result.count) throw new AppError("Customer not found", 404, "CUSTOMER_NOT_FOUND");
      await tx.auditLog.create({ data: { tenantId: input.tenantId, userId: input.userId, action: "MASTER_DISABLED", entityType: "customer", entityId: input.id, oldValue: old as never, ipAddress: input.ipAddress } });
    });
  }
}
