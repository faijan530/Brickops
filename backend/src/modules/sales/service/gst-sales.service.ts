import { AppError } from "../../../core/exceptions/app-error";
import { prisma } from "../../../core/prisma/client";
import { businessNotificationHooks } from "../../notifications/service/business-notification-hooks";
import { GstMaterialSaleRepository } from "../repository/gst-material-sale.repository";
import { GstSalesRepository } from "../repository/gst-sales.repository";
import { GstItemType, GstTaxability, PricingTaxMode } from "./gst-tax.service";
import { GstCompliantTaxService } from "./gst-compliant-tax.service";
import { SalesService } from "./sales.service";

type BrickSaleItem = { itemType?: "FINISHED_GOOD"; brickSizeId: string; materialId?: never; quantity: number; rate: number };
type MaterialSaleItem = { itemType: "MATERIAL"; materialId: string; brickSizeId?: never; quantity: number; rate: number };
type SaleCreateItem = BrickSaleItem | MaterialSaleItem;

export class GstSalesService {
  private readonly legacyService = new SalesService();
  private readonly gstRepo = new GstSalesRepository();
  private readonly gstMaterialRepo = new GstMaterialSaleRepository();
  private readonly taxService = new GstCompliantTaxService();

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

  private ensurePlantAccess(userPlants: Array<{ plantId: string }>, plantId: string) {
    if (userPlants.length > 0 && !userPlants.some((row) => row.plantId === plantId)) {
      throw new AppError("You are not authorized to access sales for this plant", 403, "PLANT_ACCESS_FORBIDDEN");
    }
  }

  private async assertPlantAccess(input: { tenantId: string; userId: string; plantId: string }) {
    const [plant, userPlants] = await Promise.all([
      this.gstRepo.findPlant(input.tenantId, input.plantId),
      this.gstRepo.listUserPlants(input.tenantId, input.userId)
    ]);
    if (!plant) throw new AppError("Plant not found or inactive", 404, "PLANT_NOT_FOUND");
    this.ensurePlantAccess(userPlants, input.plantId);
    return plant;
  }

  private toTaxItems(items: SaleCreateItem[]) {
    return items.map((row) => this.isMaterialItem(row)
      ? { itemType: "MATERIAL" as const, materialId: row.materialId, quantity: row.quantity, rate: row.rate }
      : { itemType: "FINISHED_GOOD" as const, brickSizeId: row.brickSizeId, quantity: row.quantity, rate: row.rate });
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
    pricingTaxMode?: PricingTaxMode;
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

    // Backward-compatible cut-over: requests from older clients that omit invoiceType
    // keep the exact legacy behaviour. Current BrickOps web clients always send an
    // explicit GST/NON_GST choice and therefore use GST V2.
    if (input.invoiceType === undefined) {
      return this.legacyService.create({
        tenantId: input.tenantId,
        userId: input.userId,
        plantId: input.plantId,
        customerId: input.customerId,
        salesDate: input.salesDate,
        notes: input.notes,
        transportNotes: input.transportNotes,
        idempotencyKey: input.idempotencyKey,
        receivedAmount: input.receivedAmount,
        transportCharge: input.transportCharge,
        items: input.items,
        ipAddress: input.ipAddress,
        paymentMethod: input.paymentMethod,
        cashierId: input.cashierId,
        useAdvance: input.useAdvance
      });
    }

    const materialItems = input.items.filter((row) => this.isMaterialItem(row));
    const brickItems = input.items.filter((row) => !this.isMaterialItem(row)) as BrickSaleItem[];
    if (materialItems.length > 0 && brickItems.length > 0) {
      throw new AppError(
        "Finished bricks and purchased materials must be posted as separate sales in this release.",
        400,
        "SALE_MIXED_ITEM_TYPES_NOT_SUPPORTED"
      );
    }

    const [customer] = await Promise.all([
      this.gstRepo.findCustomer(input.tenantId, input.customerId),
      this.assertPlantAccess({ tenantId: input.tenantId, userId: input.userId, plantId: input.plantId })
    ]);
    if (!customer) throw new AppError("Customer not found or inactive", 404, "CUSTOMER_NOT_FOUND");

    if (brickItems.length > 0) {
      const bricks = await this.gstRepo.findActiveBricks(input.tenantId, brickItems.map((row) => row.brickSizeId));
      if (bricks.length !== new Set(brickItems.map((row) => row.brickSizeId)).size) {
        throw new AppError("One or more brick sizes are invalid", 400, "SALE_BRICK_INVALID");
      }
    }

    const invoiceType = input.invoiceType;
    const saleDate = new Date(input.salesDate);

    // Fail before any stock/ledger mutation when GST setup, GSTIN, state/place-of-supply,
    // HSN or taxability is invalid. The repository recalculates inside its transaction.
    if (invoiceType === "GST") {
      await this.taxService.calculate({
        tenantId: input.tenantId,
        plantId: input.plantId,
        customerId: input.customerId,
        saleDate,
        invoiceType,
        pricingTaxMode: input.pricingTaxMode,
        transportCharge: input.transportCharge ?? 0,
        items: this.toTaxItems(input.items)
      });
    }

    if (materialItems.length > 0) {
      const result = await this.gstMaterialRepo.create({
        tenantId: input.tenantId,
        userId: input.userId,
        plantId: input.plantId,
        customerId: input.customerId,
        salesDate: saleDate,
        notes: input.notes,
        transportNotes: input.transportNotes,
        idempotencyKey: input.idempotencyKey,
        invoiceType,
        pricingTaxMode: input.pricingTaxMode,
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

    const result = await this.gstRepo.create({
      tenantId: input.tenantId,
      userId: input.userId,
      plantId: input.plantId,
      customerId: input.customerId,
      salesDate: saleDate,
      notes: input.notes,
      transportNotes: input.transportNotes,
      idempotencyKey: input.idempotencyKey,
      invoiceType,
      pricingTaxMode: input.pricingTaxMode,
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
  }

  async taxPreview(input: {
    tenantId: string;
    userId: string;
    plantId: string;
    customerId: string;
    salesDate: string;
    invoiceType: "GST" | "NON_GST";
    pricingTaxMode?: PricingTaxMode;
    transportCharge?: number;
    items: SaleCreateItem[];
  }) {
    await this.assertPlantAccess(input);
    const materialItems = input.items.filter((row) => this.isMaterialItem(row));
    const brickItems = input.items.filter((row) => !this.isMaterialItem(row));
    if (materialItems.length > 0 && brickItems.length > 0) {
      throw new AppError("Preview finished goods and purchased materials separately.", 400, "SALE_MIXED_ITEM_TYPES_NOT_SUPPORTED");
    }
    return this.taxService.calculate({
      tenantId: input.tenantId,
      plantId: input.plantId,
      customerId: input.customerId,
      saleDate: new Date(input.salesDate),
      invoiceType: input.invoiceType,
      pricingTaxMode: input.pricingTaxMode,
      transportCharge: input.transportCharge ?? 0,
      items: this.toTaxItems(input.items)
    });
  }

  async getGstSetup(input: { tenantId: string; userId: string; plantId: string }) {
    await this.assertPlantAccess(input);
    return this.taxService.getSetup({ tenantId: input.tenantId, plantId: input.plantId });
  }

  async upsertGstRegistration(input: {
    tenantId: string;
    userId: string;
    plantId: string;
    gstRegistered: boolean;
    gstin?: string | null;
    legalName: string;
    tradeName?: string | null;
    address?: string | null;
    stateCode: string;
    brickTaxScheme?: string | null;
    defaultBrickHsnCode?: string | null;
    defaultBrickGstRate?: number | null;
    effectiveFrom?: string;
  }) {
    await this.assertPlantAccess(input);
    return this.taxService.upsertRegistration({
      ...input,
      effectiveFrom: input.effectiveFrom ? new Date(input.effectiveFrom) : undefined
    });
  }

  async upsertItemTaxProfile(input: {
    tenantId: string;
    userId: string;
    itemType: GstItemType;
    brickSizeId?: string | null;
    materialId?: string | null;
    hsnCode: string;
    taxability: GstTaxability;
    gstRate: number;
    effectiveFrom?: string;
    sourceNote?: string | null;
  }) {
    if (input.itemType === "FINISHED_GOOD") {
      const rows = await this.gstRepo.findActiveBricks(input.tenantId, input.brickSizeId ? [input.brickSizeId] : []);
      if (rows.length !== 1) throw new AppError("Brick size not found or inactive", 404, "SALE_BRICK_INVALID");
    } else {
      if (!input.materialId) throw new AppError("Material is required", 400, "GST_ITEM_REFERENCE_INVALID");
      const material = await prisma.materialType.findFirst({
        where: { tenantId: input.tenantId, id: input.materialId, status: "ACTIVE", deletedAt: null },
        select: { id: true }
      });
      if (!material) throw new AppError("Material not found or inactive", 404, "MATERIAL_NOT_FOUND");
    }

    return this.taxService.upsertItemTaxProfile({
      ...input,
      effectiveFrom: input.effectiveFrom ? new Date(input.effectiveFrom) : undefined
    });
  }

  list(input: Parameters<SalesService["list"]>[0]) {
    return this.legacyService.list(input);
  }

  exportPdf(input: Parameters<SalesService["exportPdf"]>[0]) {
    return this.legacyService.exportPdf(input);
  }

  cancel(input: Parameters<SalesService["cancel"]>[0]) {
    return this.legacyService.cancel(input);
  }

  async getById(tenantId: string, userId: string, id: string) {
    const sale = await this.legacyService.getById(tenantId, userId, id);
    const taxSnapshot = await this.taxService.getTaxSnapshot(tenantId, id);
    return { ...sale, taxSnapshot };
  }
}
