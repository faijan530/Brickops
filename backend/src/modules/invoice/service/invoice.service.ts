import { InvoiceType, Prisma } from "@prisma/client";
import { AppError } from "../../../core/exceptions/app-error";
import { prisma } from "../../../core/prisma/client";
import { buildInvoicePdf } from "./invoice-pdf";

export class InvoiceService {
  private ensurePlantAccess(userPlants: Array<{ plantId: string }>, plantId: string) {
    if (userPlants.length > 0 && !userPlants.some((row) => row.plantId === plantId)) {
      throw new AppError("You are not authorized to access invoices for this plant", 403, "PLANT_ACCESS_FORBIDDEN");
    }
  }

  private async getAuthorizedSnapshot(tenantId: string, userId: string, saleId: string) {
    const snapshot = await prisma.invoiceSnapshot.findFirst({
      where: { tenantId, saleId },
      include: { items: { orderBy: [{ createdAt: "asc" }, { id: "asc" }] } }
    });
    if (!snapshot) throw new AppError("Invoice not found", 404, "INVOICE_NOT_FOUND");

    const userPlants = await prisma.userPlant.findMany({ where: { tenantId, userId }, select: { plantId: true } });
    this.ensurePlantAccess(userPlants, snapshot.plantId);
    return snapshot;
  }

  async getInvoice(tenantId: string, userId: string, saleId: string) {
    return this.getAuthorizedSnapshot(tenantId, userId, saleId);
  }

  async listInvoices(input: {
    tenantId: string;
    userId: string;
    plantId?: string;
    customerName?: string;
    invoiceType?: InvoiceType;
    search?: string;
    dateFrom?: string;
    dateTo?: string;
    page?: number;
    pageSize?: number;
  }) {
    const userPlants = await prisma.userPlant.findMany({ where: { tenantId: input.tenantId, userId: input.userId }, select: { plantId: true } });
    if (input.plantId) this.ensurePlantAccess(userPlants, input.plantId);
    const scopedPlantIds = userPlants.length > 0 ? userPlants.map((row) => row.plantId) : undefined;
    const page = input.page ?? 1;
    const pageSize = input.pageSize ?? 20;

    const where: Prisma.InvoiceSnapshotWhereInput = {
      tenantId: input.tenantId,
      ...(input.plantId ? { plantId: input.plantId } : {}),
      ...(scopedPlantIds && !input.plantId ? { plantId: { in: scopedPlantIds } } : {}),
      ...(input.customerName ? { customerName: { contains: input.customerName, mode: "insensitive" } } : {}),
      ...(input.invoiceType ? { invoiceType: input.invoiceType } : {}),
      ...(input.search
        ? {
            OR: [
              { invoiceNumber: { contains: input.search, mode: "insensitive" } },
              { customerName: { contains: input.search, mode: "insensitive" } },
              { customerMobile: { contains: input.search, mode: "insensitive" } },
              { customerGstin: { contains: input.search, mode: "insensitive" } }
            ]
          }
        : {}),
      ...(input.dateFrom || input.dateTo
        ? {
            salesDate: {
              ...(input.dateFrom ? { gte: new Date(input.dateFrom) } : {}),
              ...(input.dateTo ? { lte: new Date(input.dateTo) } : {})
            }
          }
        : {})
    };

    const [rows, total] = await prisma.$transaction([
      prisma.invoiceSnapshot.findMany({
        where,
        orderBy: [{ salesDate: "desc" }, { createdAt: "desc" }, { id: "desc" }],
        skip: (page - 1) * pageSize,
        take: pageSize
      }),
      prisma.invoiceSnapshot.count({ where })
    ]);

    return { rows, total, page, pageSize };
  }

  async getInvoicePdf(tenantId: string, userId: string, saleId: string) {
    const invoice = await this.getAuthorizedSnapshot(tenantId, userId, saleId);
    return buildInvoicePdf({
      companyName: "BrickOps",
      invoiceNumber: invoice.invoiceNumber,
      customerName: invoice.customerName,
      salesDate: invoice.salesDate.toISOString(),
      items: invoice.items.map((row) => ({ name: row.itemName, quantity: row.quantity.toString(), rate: row.rate.toString(), amount: row.amount.toString() })),
      materialTotal: invoice.subtotalAmount.toString(),
      transportationCharge: invoice.transportCharge.toString(),
      taxableAmount: invoice.taxableAmount.toString(),
      gstAmount: invoice.gstAmount.toString(),
      grandTotal: invoice.totalAmount.toString(),
      paid: invoice.totalAmount.sub(invoice.dueAmount).toString(),
      due: invoice.dueAmount.toString(),
      transportationNotes: invoice.transportNotes
    });
  }
}
