import { SalesStatus } from "@prisma/client";
import { AppError } from "../../../core/exceptions/app-error";
import { SalesRepository } from "../repository/sales.repository";
import { buildSalesReportPdf } from "./sales-report-pdf";
import { buildSalesReportDateRangeLabel, buildSalesReportFileName, formatSalesReportDate, formatSalesReportDateTime } from "./sales-report-format";

export class SalesService {
  private readonly repo = new SalesRepository();

  private ensurePlantAccess(userPlants: Array<{ plantId: string }>, plantId: string) {
    if (userPlants.length > 0 && !userPlants.some((row) => row.plantId === plantId)) {
      throw new AppError("You are not authorized to access sales for this plant", 403, "PLANT_ACCESS_FORBIDDEN");
    }
  }

  async create(input: {
    tenantId: string;
    userId: string;
    plantId: string;
    customerId: string;
    salesDate: string;
    notes?: string;
    transportNotes?: string;
    idempotencyKey: string;
    invoiceType?: "GST" | "NON_GST";
    receivedAmount?: number;
    transportCharge?: number;
    items: Array<{ brickSizeId: string; quantity: number; rate: number }>;
    ipAddress?: string;
    paymentMethod?: "CASH" | "UPI" | "BANK_TRANSFER" | "CHEQUE";
    cashierId?: string;
    useAdvance?: boolean;
  }) {
    if (!input.items.length) throw new AppError("At least one sale item is required", 400, "SALE_ITEMS_REQUIRED");
    if (!input.idempotencyKey) throw new AppError("Idempotency key is required", 400, "SALE_IDEMPOTENCY_REQUIRED");

    const [customer, plant, userPlants, bricks] = await Promise.all([
      this.repo.findCustomer(input.tenantId, input.customerId),
      this.repo.findPlant(input.tenantId, input.plantId),
      this.repo.listUserPlants(input.tenantId, input.userId),
      this.repo.findActiveBricks(input.tenantId, input.items.map((row) => row.brickSizeId))
    ]);

    if (!customer) throw new AppError("Customer not found or inactive", 404, "CUSTOMER_NOT_FOUND");
    if (!plant) throw new AppError("Plant not found or inactive", 404, "PLANT_NOT_FOUND");
    this.ensurePlantAccess(userPlants, input.plantId);
    if (bricks.length !== new Set(input.items.map((x) => x.brickSizeId)).size) {
      throw new AppError("One or more brick sizes are invalid", 400, "SALE_BRICK_INVALID");
    }

    try {
      return await this.repo.create({
        tenantId: input.tenantId,
        userId: input.userId,
        plantId: input.plantId,
        customerId: input.customerId,
        salesDate: new Date(input.salesDate),
        notes: input.notes,
        transportNotes: input.transportNotes,
        idempotencyKey: input.idempotencyKey,
        invoiceType: input.invoiceType ?? "GST",
        receivedAmount: input.receivedAmount ?? 0,
        transportCharge: input.transportCharge ?? 0,
        items: input.items,
        ipAddress: input.ipAddress,
        paymentMethod: input.paymentMethod,
        cashierId: input.cashierId,
        useAdvance: input.useAdvance
      });
    } catch (error: any) {
      if (error.message?.includes("Insufficient finished stock")) {
        throw new AppError(error.message, 400, "INSUFFICIENT_FINISHED_STOCK");
      }
      if (error.message?.startsWith("Invalid paid amount")) {
        throw new AppError(error.message, 400, "SALE_PAYMENT_INVALID");
      }
      if (error.message?.startsWith("Invalid transport charge")) {
        throw new AppError(error.message, 400, "SALE_TRANSPORT_INVALID");
      }
      throw error;
    }
  }

  async list(input: {
    tenantId: string;
    userId: string;
    search?: string;
    invoiceNumber?: string;
    salesDateFrom?: string;
    salesDateTo?: string;
    paymentStatus?: "DUE" | "PAID";
    plantId?: string;
    customerId?: string;
    salesStatus?: SalesStatus;
    page?: number;
    pageSize?: number;
  }) {
    const userPlants = await this.repo.listUserPlants(input.tenantId, input.userId);
    if (input.plantId) this.ensurePlantAccess(userPlants, input.plantId);
    const scopedPlantIds = userPlants.length > 0 ? userPlants.map((row) => row.plantId) : undefined;
    return this.repo.list({ ...input, plantIds: scopedPlantIds });
  }

  async exportPdf(input: {
    tenantId: string;
    userId: string;
    search?: string;
    invoiceNumber?: string;
    salesDateFrom?: string;
    salesDateTo?: string;
    paymentStatus?: "DUE" | "PAID";
    plantId?: string;
    customerId?: string;
    salesStatus?: SalesStatus;
  }) {
    const userPlants = await this.repo.listUserPlants(input.tenantId, input.userId);
    if (input.plantId) this.ensurePlantAccess(userPlants, input.plantId);
    const scopedPlantIds = userPlants.length > 0 ? userPlants.map((row) => row.plantId) : undefined;
    const report = await this.repo.listForPdf({ ...input, plantIds: scopedPlantIds });

    if (!report.rows.length) {
      throw new AppError("No sales records found for the selected filters.", 404, "SALES_REPORT_EMPTY");
    }

    const rows = report.rows.map((row, index) => ({
      index: index + 1,
      salesDate: formatSalesReportDate(row.salesDate.toISOString()),
      invoiceNumber: row.invoiceNumber ?? "-",
      customerName: row.customer?.name ?? "-",
      customerMobile: row.customer?.mobile ?? "-",
      brickSize: row.items.map((item) => item.brickSize?.name).filter(Boolean).join(", ") || "-",
      quantity: row.items.reduce((sum, item) => sum + Number(item.quantity ?? 0), 0),
      totalAmount: Number(row.totalAmount ?? 0),
      paidAmount: Number(row.totalAmount ?? 0) - Number(row.dueAmount ?? 0),
      cashReceivedAmount: Number(row.paidAmount ?? 0),
      advanceUsedAmount: Number(row.totalAmount ?? 0) - Number(row.dueAmount ?? 0) - Number(row.paidAmount ?? 0),
      dueAmount: Number(row.dueAmount ?? 0),
      status: Number(row.dueAmount ?? 0) > 0 ? "DUE" as const : "PAID" as const
    }));

    const pdf = buildSalesReportPdf({
      generatedAtLabel: formatSalesReportDateTime(new Date()),
      paymentStatusLabel: input.paymentStatus === "DUE" ? "Due" : input.paymentStatus === "PAID" ? "Paid" : "All",
      dateRangeLabel: buildSalesReportDateRangeLabel(input),
      rows,
      summary: {
        salesRecords: report.summary.salesRecords,
        totalBilling: Number(report.summary.totalBilling ?? 0),
        totalReceived: Number(report.summary.totalReceived ?? 0),
        totalDue: Number(report.summary.totalDue ?? 0)
      }
    });

    return {
      pdf,
      fileName: buildSalesReportFileName(input)
    };
  }

  async getById(tenantId: string, userId: string, id: string) {
    const sale = await this.repo.findById(tenantId, id);
    if (!sale) throw new AppError("Sale not found", 404, "SALE_NOT_FOUND");
    const userPlants = await this.repo.listUserPlants(tenantId, userId);
    this.ensurePlantAccess(userPlants, sale.plantId);
    return sale;
  }

  async cancel(input: { tenantId: string; userId: string; saleId: string; idempotencyKey: string; ipAddress?: string }) {
    const sale = await this.repo.findById(input.tenantId, input.saleId);
    if (!sale) throw new AppError("Sale not found", 404, "SALE_NOT_FOUND");
    const userPlants = await this.repo.listUserPlants(input.tenantId, input.userId);
    this.ensurePlantAccess(userPlants, sale.plantId);

    try {
      const updated = await this.repo.cancel(input);
      if (!updated) throw new AppError("Sale not found", 404, "SALE_NOT_FOUND");
      return updated;
    } catch (error: any) {
      if (error.message?.startsWith("Invalid status transition")) throw new AppError(error.message, 400, "SALE_STATUS_INVALID_TRANSITION");
      if (error.message?.startsWith("Stale status update")) throw new AppError(error.message, 409, "SALE_STATUS_STALE");
      throw error;
    }
  }
}
