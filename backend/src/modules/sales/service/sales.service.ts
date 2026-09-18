import { SalesStatus } from "@prisma/client";
import { AppError } from "../../../core/exceptions/app-error";
import { businessNotificationHooks } from "../../notifications/service/business-notification-hooks";
import { assertOperationalPlantAccess, resolveOperationalPlantScope } from "../../../shared/security/plant-scope";
import { SalesRepository } from "../repository/sales.repository";
import { MaterialSaleRepository } from "../repository/material-sale.repository";
import { buildSalesReportPdf } from "./sales-report-pdf";
import { buildSalesReportDateRangeLabel, buildSalesReportFileName, formatSalesReportDate, formatSalesReportDateTime } from "./sales-report-format";

type BrickSaleItem = { itemType?: "FINISHED_GOOD"; brickSizeId: string; materialId?: never; quantity: number; rate: number };
type MaterialSaleItem = { itemType: "MATERIAL"; materialId: string; brickSizeId?: never; quantity: number; rate: number };
type SaleCreateItem = BrickSaleItem | MaterialSaleItem;

export class SalesService {
  private readonly repo = new SalesRepository();
  private readonly materialRepo = new MaterialSaleRepository();

  private ensurePlantAccess(scope: Awaited<ReturnType<typeof resolveOperationalPlantScope>>, plantId: string) {
    assertOperationalPlantAccess(scope, plantId, "You are not authorized to access sales for this plant");
  }

  private isMaterialItem(item: SaleCreateItem): item is MaterialSaleItem {
    return item.itemType === "MATERIAL" || "materialId" in item;
  }

  private async notifyCreated(input: { tenantId: string; userId: string; plantId: string }, result: unknown) {
    const envelope = result as {
      sale?: { id?: string; invoiceNumber?: string | null; totalAmount?: unknown };
      id?: string;
      invoiceNumber?: string | null;
      totalAmount?: unknown;
      reused?: boolean;
    };
    if (envelope.reused) return;
    const sale = envelope.sale ?? envelope;
    if (!sale.id) return;
    await businessNotificationHooks.saleCreated({
      tenantId: input.tenantId,
      actorUserId: input.userId,
      plantId: input.plantId,
      saleId: sale.id,
      invoiceNumber: sale.invoiceNumber,
      totalAmount: sale.totalAmount
    });
  }

  private async enrichMaterialItems<T extends { id: string; items?: any[] }>(tenantId: string, rows: T[]): Promise<T[]> {
    if (!rows.length) return rows;
    const map = await this.materialRepo.findMaterialItemsForSaleIds(tenantId, rows.map((row) => row.id));
    return rows.map((row) => {
      const materialItems = map.get(row.id);
      return materialItems?.length ? ({ ...row, items: materialItems } as T) : row;
    });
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
    items: SaleCreateItem[];
    ipAddress?: string;
    paymentMethod?: "CASH" | "UPI" | "BANK_TRANSFER" | "CHEQUE";
    cashierId?: string;
    useAdvance?: boolean;
  }) {
    if (!input.items.length) throw new AppError("At least one sale item is required", 400, "SALE_ITEMS_REQUIRED");
    if (!input.idempotencyKey) throw new AppError("Idempotency key is required", 400, "SALE_IDEMPOTENCY_REQUIRED");

    const materialItems = input.items.filter((row) => this.isMaterialItem(row));
    const brickItems = input.items.filter((row) => !this.isMaterialItem(row)) as BrickSaleItem[];
    if (materialItems.length > 0 && brickItems.length > 0) {
      throw new AppError(
        "Finished bricks and purchased materials must be posted as separate sales in this release.",
        400,
        "SALE_MIXED_ITEM_TYPES_NOT_SUPPORTED"
      );
    }

    const [customer, plant, plantScope] = await Promise.all([
      this.repo.findCustomer(input.tenantId, input.customerId),
      this.repo.findPlant(input.tenantId, input.plantId),
      resolveOperationalPlantScope(input.tenantId, input.userId)
    ]);
    if (!customer) throw new AppError("Customer not found or inactive", 404, "CUSTOMER_NOT_FOUND");
    if (!plant) throw new AppError("Plant not found or inactive", 404, "PLANT_NOT_FOUND");
    this.ensurePlantAccess(plantScope, input.plantId);

    if (materialItems.length > 0) {
      const result = await this.materialRepo.create({
        tenantId: input.tenantId,
        userId: input.userId,
        plantId: input.plantId,
        customerId: input.customerId,
        salesDate: new Date(input.salesDate),
        notes: input.notes,
        transportNotes: input.transportNotes,
        idempotencyKey: input.idempotencyKey,
        invoiceType: input.invoiceType ?? "NON_GST",
        receivedAmount: input.receivedAmount ?? 0,
        transportCharge: input.transportCharge ?? 0,
        items: materialItems.map((row) => ({ materialId: row.materialId, quantity: row.quantity, rate: row.rate })),
        ipAddress: input.ipAddress,
        paymentMethod: input.paymentMethod,
        cashierId: input.cashierId,
        useAdvance: input.useAdvance
      });
      await this.notifyCreated(input, result);
      return result;
    }

    const bricks = await this.repo.findActiveBricks(input.tenantId, brickItems.map((row) => row.brickSizeId));
    if (bricks.length !== new Set(brickItems.map((x) => x.brickSizeId)).size) {
      throw new AppError("One or more brick sizes are invalid", 400, "SALE_BRICK_INVALID");
    }

    try {
      const result = await this.repo.create({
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
        items: brickItems,
        ipAddress: input.ipAddress,
        paymentMethod: input.paymentMethod,
        cashierId: input.cashierId,
        useAdvance: input.useAdvance
      });
      await this.notifyCreated(input, result);
      return result;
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

  async listMaterialOptions(input: { tenantId: string; userId: string; plantId: string; includeNonSellable?: boolean }) {
    const [plant, plantScope] = await Promise.all([
      this.repo.findPlant(input.tenantId, input.plantId),
      resolveOperationalPlantScope(input.tenantId, input.userId)
    ]);
    if (!plant) throw new AppError("Plant not found or inactive", 404, "PLANT_NOT_FOUND");
    this.ensurePlantAccess(plantScope, input.plantId);
    return this.materialRepo.listMaterialOptions(input);
  }

  async updateMaterialConfig(input: {
    tenantId: string;
    userId: string;
    materialId: string;
    isSellable: boolean;
    defaultSaleRate?: number | null;
    salesDescription?: string | null;
    hsnCode?: string | null;
    defaultGstRate?: number | null;
  }) {
    return this.materialRepo.updateMaterialConfig(input);
  }

  async setMaterialValuationBaseline(input: {
    tenantId: string;
    userId: string;
    plantId: string;
    materialId: string;
    unitCost: number;
    reason: string;
  }) {
    const [plant, plantScope] = await Promise.all([
      this.repo.findPlant(input.tenantId, input.plantId),
      resolveOperationalPlantScope(input.tenantId, input.userId)
    ]);
    if (!plant) throw new AppError("Plant not found or inactive", 404, "PLANT_NOT_FOUND");
    this.ensurePlantAccess(plantScope, input.plantId);
    return this.materialRepo.setValuationBaseline(input);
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
    const plantScope = await resolveOperationalPlantScope(input.tenantId, input.userId);
    if (input.plantId) this.ensurePlantAccess(plantScope, input.plantId);
    const scopedPlantIds = plantScope.allPlants ? undefined : plantScope.plantIds;
    const result = await this.repo.list({ ...input, plantIds: scopedPlantIds });
    const rows = await this.enrichMaterialItems(input.tenantId, result.rows);
    return { ...result, rows };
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
    const plantScope = await resolveOperationalPlantScope(input.tenantId, input.userId);
    if (input.plantId) this.ensurePlantAccess(plantScope, input.plantId);
    const scopedPlantIds = plantScope.allPlants ? undefined : plantScope.plantIds;
    const report = await this.repo.listForPdf({ ...input, plantIds: scopedPlantIds });

    if (!report.rows.length) {
      throw new AppError("No sales records found for the selected filters.", 404, "SALES_REPORT_EMPTY");
    }

    const enrichedRows = await this.enrichMaterialItems(input.tenantId, report.rows);
    const rows = enrichedRows.map((row, index) => ({
      index: index + 1,
      salesDate: formatSalesReportDate(row.salesDate.toISOString()),
      invoiceNumber: row.invoiceNumber ?? "-",
      customerName: row.customer?.name ?? "-",
      customerMobile: row.customer?.mobile ?? "-",
      brickSize: row.items
        .map((item: any) => item.brickSize?.name ?? item.itemName ?? item.itemNameSnapshot)
        .filter(Boolean)
        .join(", ") || "-",
      quantity: row.items.reduce((sum: number, item: any) => sum + Number(item.quantity ?? 0), 0),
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

    return { pdf, fileName: buildSalesReportFileName(input) };
  }

  async getById(tenantId: string, userId: string, id: string) {
    const sale = await this.repo.findById(tenantId, id);
    if (!sale) throw new AppError("Sale not found", 404, "SALE_NOT_FOUND");
    const plantScope = await resolveOperationalPlantScope(tenantId, userId);
    this.ensurePlantAccess(plantScope, sale.plantId);
    const [enriched] = await this.enrichMaterialItems(tenantId, [sale]);
    return enriched;
  }

  async cancel(input: { tenantId: string; userId: string; saleId: string; idempotencyKey: string; ipAddress?: string }) {
    const sale = await this.repo.findById(input.tenantId, input.saleId);
    if (!sale) throw new AppError("Sale not found", 404, "SALE_NOT_FOUND");
    const plantScope = await resolveOperationalPlantScope(input.tenantId, input.userId);
    this.ensurePlantAccess(plantScope, sale.plantId);

    if (await this.materialRepo.isMaterialSale(input.tenantId, input.saleId)) {
      const updated = await this.materialRepo.cancel(input);
      if (!updated) throw new AppError("Sale not found", 404, "SALE_NOT_FOUND");
      await businessNotificationHooks.saleCancelled({
        tenantId: input.tenantId,
        actorUserId: input.userId,
        plantId: sale.plantId,
        saleId: input.saleId,
        invoiceNumber: sale.invoiceNumber
      });
      return updated;
    }

    try {
      const updated = await this.repo.cancel(input);
      if (!updated) throw new AppError("Sale not found", 404, "SALE_NOT_FOUND");
      await businessNotificationHooks.saleCancelled({
        tenantId: input.tenantId,
        actorUserId: input.userId,
        plantId: sale.plantId,
        saleId: input.saleId,
        invoiceNumber: sale.invoiceNumber
      });
      return updated;
    } catch (error: any) {
      if (error.message?.startsWith("Invalid status transition")) throw new AppError(error.message, 400, "SALE_STATUS_INVALID_TRANSITION");
      if (error.message?.startsWith("Stale status update")) throw new AppError(error.message, 409, "SALE_STATUS_STALE");
      throw error;
    }
  }
}
