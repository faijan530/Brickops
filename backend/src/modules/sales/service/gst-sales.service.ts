import { AppError } from "../../../core/exceptions/app-error";
import { prisma } from "../../../core/prisma/client";
import { GstMaterialSaleRepository } from "../repository/gst-material-sale.repository";
import { GstSalesRepository } from "../repository/gst-sales.repository";
import { GstTaxService, GstItemType, GstTaxability, PricingTaxMode } from "./gst-tax.service";
import { SalesService } from "./sales.service";

type BrickSaleItem = { itemType?: "FINISHED_GOOD"; brickSizeId: string; materialId?: never; quantity: number; rate: number };
type MaterialSaleItem = { itemType: "MATERIAL"; materialId: string; brickSizeId?: never; quantity: number; rate: number };
type SaleCreateItem = BrickSaleItem | MaterialSaleItem;

/**
 * GST V2 write/preview/configuration facade.
 * Legacy SalesService remains the proven read/cancel/report implementation and is
 * composed here rather than inherited, keeping GST posting isolated and rollback-safe.
 */
export class GstSalesService {
  private readonly gstRepo = new GstSalesRepository();
  private readonly gstMaterialRepo = new GstMaterialSaleRepository();
  private readonly taxService = new GstTaxService();
  private readonly legacyService = new SalesService();

  private isMaterialItem(item: SaleCreateItem): item is MaterialSaleItem {
    return item.itemType === "MATERIAL" || "materialId" in item;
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

    if (materialItems.length > 0) {
      return this.gstMaterialRepo.create({
        tenantId: input.tenantId,
        userId: input.userId,
        plantId: input.plantId,
        customerId: input.customerId,
        salesDate: new Date(input.salesDate),
        notes: input.notes,
        transportNotes: input.transportNotes,
        idempotencyKey: input.idempotencyKey,
        invoiceType: input.invoiceType ?? "NON_GST",
        pricingTaxMode: input.pricingTaxMode,
        receivedAmount: input.receivedAmount ?? 0,
        transportCharge: input.transportCharge ?? 0,
        items: materialItems.map((row) => ({ materialId: row.materialId, quantity: row.quantity, rate: row.rate })),
        ipAddress: input.ipAddress,
        paymentMethod: input.paymentMethod,
        cashierId: input.cashierId,
        useAdvance: input.useAdvance
      });
    }

    const bricks = await this.gstRepo.findActiveBricks(input.tenantId, brickItems.map((row) => row.brickSizeId));
    if (bricks.length !== new Set(brickItems.map((row) => row.brickSizeId)).size) {
      throw new AppError("One or more brick sizes are invalid", 400, "SALE_BRICK_INVALID");
    }

    return this.gstRepo.create({
      tenantId: input.tenantId,
      userId: input.userId,
      plantId: input.plantId,
      customerId: input.customerId,
      salesDate: new Date(input.salesDate),
      notes: input.notes,
      transportNotes: input.transportNotes,
      idempotencyKey: input.idempotencyKey,
      invoiceType: input.invoiceType ?? "NON_GST",
      pricingTaxMode: input.pricingTaxMode,
      receivedAmount: input.receivedAmount ?? 0,
      transportCharge: input.transportCharge ?? 0,
      items: brickItems,
      ipAddress: input.ipAddress,
      paymentMethod: input.paymentMethod,
      cashierId: input.cashierId,
      useAdvance: input.useAdvance
    });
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
      items: input.items.map((row) => this.isMaterialItem(row)
        ? { itemType: "MATERIAL" as const, materialId: row.materialId, quantity: row.quantity, rate: row.rate }
        : { itemType: "FINISHED_GOOD" as const, brickSizeId: row.brickSizeId, quantity: row.quantity, rate: row.rate })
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
      if (!input.brickSizeId) throw new AppError("Brick size is required", 400, "GST_ITEM_REFERENCE_INVALID");
      const brick = await prisma.brickSize.findFirst({
        where: { tenantId: input.tenantId, id: input.brickSizeId, status: "ACTIVE", deletedAt: null },
        select: { id: true }
      });
      if (!brick) throw new AppError("Brick size not found or inactive", 404, "SALE_BRICK_INVALID");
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

  async getById(tenantId: string, userId: string, id: string) {
    const sale = await this.legacyService.getById(tenantId, userId, id);
    const taxSnapshot = await this.taxService.getTaxSnapshot(tenantId, id);
    return { ...sale, taxSnapshot };
  }
}
