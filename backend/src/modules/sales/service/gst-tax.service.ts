import { Prisma } from "@prisma/client";
import { randomUUID } from "node:crypto";
import { prisma } from "../../../core/prisma/client";
import { AppError } from "../../../core/exceptions/app-error";

export type GstItemType = "FINISHED_GOOD" | "MATERIAL";
export type GstTaxability = "TAXABLE" | "EXEMPT" | "NIL_RATED" | "NON_GST";
export type PricingTaxMode = "EXCLUSIVE_OF_TAX" | "INCLUSIVE_OF_TAX";
export type GstInvoiceType = "GST" | "NON_GST";

export type GstSaleItemInput = {
  itemType: GstItemType;
  brickSizeId?: string;
  materialId?: string;
  quantity: number;
  rate: number;
};

export type GstTaxLine = {
  lineIndex: number;
  itemType: GstItemType;
  brickSizeId: string | null;
  materialId: string | null;
  itemName: string;
  hsnCode: string | null;
  taxability: GstTaxability;
  quantity: Prisma.Decimal;
  rate: Prisma.Decimal;
  lineAmount: Prisma.Decimal;
  taxableValue: Prisma.Decimal;
  gstRate: Prisma.Decimal;
  cgstRate: Prisma.Decimal;
  cgstAmount: Prisma.Decimal;
  sgstRate: Prisma.Decimal;
  sgstAmount: Prisma.Decimal;
  igstRate: Prisma.Decimal;
  igstAmount: Prisma.Decimal;
  taxAmount: Prisma.Decimal;
};

export type GstTaxCalculation = {
  taxEngineVersion: "GST_V2";
  documentType: "TAX_INVOICE" | "NON_GST_INVOICE" | "BILL_OF_SUPPLY";
  pricingTaxMode: PricingTaxMode;
  invoiceType: GstInvoiceType;
  subtotalAmount: Prisma.Decimal;
  transportCharge: Prisma.Decimal;
  taxableAmount: Prisma.Decimal;
  gstAmount: Prisma.Decimal;
  totalAmount: Prisma.Decimal;
  sellerGstin: string | null;
  sellerLegalName: string | null;
  sellerAddress: string | null;
  sellerStateCode: string | null;
  buyerGstin: string | null;
  buyerName: string | null;
  buyerAddress: string | null;
  buyerStateCode: string | null;
  placeOfSupplyStateCode: string | null;
  cgstAmount: Prisma.Decimal;
  sgstAmount: Prisma.Decimal;
  igstAmount: Prisma.Decimal;
  roundOff: Prisma.Decimal;
  lines: GstTaxLine[];
};

type SqlClient = Pick<Prisma.TransactionClient, "$queryRaw" | "$executeRaw">;

type RegistrationRow = {
  id: string;
  gstRegistered: boolean;
  gstin: string | null;
  legalName: string;
  tradeName: string | null;
  address: string | null;
  stateCode: string;
  brickTaxScheme: string | null;
  defaultBrickHsnCode: string | null;
  defaultBrickGstRate: Prisma.Decimal | null;
  effectiveFrom: Date;
  effectiveTo: Date | null;
};

type CustomerTaxRow = {
  name: string;
  gstin: string | null;
  state: string | null;
  address: string | null;
  billingAddress: string | null;
  shippingAddress: string | null;
};

type ItemProfileRow = {
  id: string | null;
  itemName: string;
  hsnCode: string | null;
  taxability: GstTaxability | null;
  gstRate: Prisma.Decimal | null;
};

const D = (value: Prisma.Decimal.Value) => new Prisma.Decimal(value);
const money = (value: Prisma.Decimal.Value) => D(value).toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);
const rate4 = (value: Prisma.Decimal.Value) => D(value).toDecimalPlaces(4, Prisma.Decimal.ROUND_HALF_UP);
const qty3 = (value: Prisma.Decimal.Value) => D(value).toDecimalPlaces(3, Prisma.Decimal.ROUND_HALF_UP);
const ZERO = D(0);

const STATE_CODES: Record<string, string> = {
  "jammu and kashmir": "01",
  "himachal pradesh": "02",
  punjab: "03",
  chandigarh: "04",
  uttarakhand: "05",
  haryana: "06",
  delhi: "07",
  rajasthan: "08",
  "uttar pradesh": "09",
  bihar: "10",
  sikkim: "11",
  "arunachal pradesh": "12",
  nagaland: "13",
  manipur: "14",
  mizoram: "15",
  tripura: "16",
  meghalaya: "17",
  assam: "18",
  "west bengal": "19",
  jharkhand: "20",
  odisha: "21",
  chhattisgarh: "22",
  "madhya pradesh": "23",
  gujarat: "24",
  "dadra and nagar haveli and daman and diu": "26",
  maharashtra: "27",
  "andhra pradesh": "37",
  karnataka: "29",
  goa: "30",
  lakshadweep: "31",
  kerala: "32",
  "tamil nadu": "33",
  puducherry: "34",
  "andaman and nicobar islands": "35",
  telangana: "36",
  ladakh: "38"
};

function normalizeState(value?: string | null): string | null {
  if (!value) return null;
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

export function stateCodeFrom(value?: string | null, gstin?: string | null): string | null {
  const normalizedGstin = gstin?.trim().toUpperCase();
  if (normalizedGstin && /^[0-9]{2}[0-9A-Z]{13}$/.test(normalizedGstin)) return normalizedGstin.slice(0, 2);
  const state = normalizeState(value);
  if (!state) return null;
  if (/^[0-9]{2}$/.test(state)) return state;
  return STATE_CODES[state] ?? null;
}

function asDateOnly(date: Date) {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

function previousDay(date: Date) {
  const value = asDateOnly(date);
  value.setUTCDate(value.getUTCDate() - 1);
  return value;
}

function validateGstin(gstin: string | null | undefined, stateCode: string, registered: boolean) {
  if (!registered) return null;
  const normalized = gstin?.trim().toUpperCase() ?? "";
  if (!/^[0-9]{2}[0-9A-Z]{13}$/.test(normalized)) {
    throw new AppError("Enter a valid 15-character GSTIN", 400, "GSTIN_INVALID", { field: "gstin" });
  }
  if (normalized.slice(0, 2) !== stateCode) {
    throw new AppError("GSTIN state code does not match the selected registration state", 400, "GSTIN_STATE_MISMATCH", { field: "stateCode" });
  }
  return normalized;
}

function validateRate(value: number | null | undefined, field = "gstRate") {
  if (value === null || value === undefined) return null;
  if (!Number.isFinite(value) || value < 0 || value > 100) {
    throw new AppError("GST rate must be between 0 and 100", 400, "GST_RATE_INVALID", { field });
  }
  return D(value).toDecimalPlaces(2);
}

function lineReference(item: GstSaleItemInput) {
  if (item.itemType === "FINISHED_GOOD" && item.brickSizeId && !item.materialId) return;
  if (item.itemType === "MATERIAL" && item.materialId && !item.brickSizeId) return;
  throw new AppError("Invalid sellable item tax reference", 400, "GST_ITEM_REFERENCE_INVALID");
}

export class GstTaxService {
  async getRegistration(input: { tenantId: string; plantId: string; saleDate?: Date }, db: SqlClient = prisma) {
    const date = asDateOnly(input.saleDate ?? new Date());
    const rows = await db.$queryRaw<RegistrationRow[]>(Prisma.sql`
      SELECT
        "id", "gstRegistered", "gstin", "legalName", "tradeName", "address", "stateCode",
        "brickTaxScheme", "defaultBrickHsnCode", "defaultBrickGstRate", "effectiveFrom", "effectiveTo"
      FROM "GstRegistration"
      WHERE "tenantId" = ${input.tenantId}::uuid
        AND "plantId" = ${input.plantId}::uuid
        AND "isActive" = true
        AND "effectiveFrom" <= ${date}
        AND ("effectiveTo" IS NULL OR "effectiveTo" >= ${date})
      ORDER BY "effectiveFrom" DESC, "createdAt" DESC
      LIMIT 1
    `);
    return rows[0] ?? null;
  }

  async getTaxSnapshot(tenantId: string, saleId: string) {
    const headers = await prisma.$queryRaw<Array<{
      saleId: string;
      taxEngineVersion: string;
      documentType: string;
      pricingTaxMode: string;
      sellerGstin: string | null;
      sellerLegalName: string | null;
      sellerAddress: string | null;
      sellerStateCode: string | null;
      buyerGstin: string | null;
      buyerName: string | null;
      buyerAddress: string | null;
      buyerStateCode: string | null;
      placeOfSupplyStateCode: string | null;
      taxableValue: Prisma.Decimal;
      cgstAmount: Prisma.Decimal;
      sgstAmount: Prisma.Decimal;
      igstAmount: Prisma.Decimal;
      totalTaxAmount: Prisma.Decimal;
      roundOff: Prisma.Decimal;
    }>>(Prisma.sql`
      SELECT * FROM "SaleTaxSnapshot"
      WHERE "tenantId" = ${tenantId}::uuid AND "saleId" = ${saleId}::uuid
      LIMIT 1
    `);
    if (!headers[0]) return null;
    const lines = await prisma.$queryRaw<Array<Record<string, unknown>>>(Prisma.sql`
      SELECT * FROM "SaleTaxLineSnapshot"
      WHERE "tenantId" = ${tenantId}::uuid AND "saleId" = ${saleId}::uuid
      ORDER BY "lineIndex" ASC
    `);
    return { ...headers[0], lines };
  }

  private async customerTaxContext(db: SqlClient, tenantId: string, customerId: string) {
    const rows = await db.$queryRaw<CustomerTaxRow[]>(Prisma.sql`
      SELECT "name", "gstin", "state", "address", "billingAddress", "shippingAddress"
      FROM "Customer"
      WHERE "tenantId" = ${tenantId}::uuid AND "id" = ${customerId}::uuid AND "deletedAt" IS NULL
      LIMIT 1
    `);
    const customer = rows[0];
    if (!customer) throw new AppError("Customer not found", 404, "CUSTOMER_NOT_FOUND");
    return customer;
  }

  private async resolveItemProfile(
    db: SqlClient,
    input: { tenantId: string; item: GstSaleItemInput; saleDate: Date; registration: RegistrationRow }
  ): Promise<ItemProfileRow> {
    lineReference(input.item);
    const date = asDateOnly(input.saleDate);

    if (input.item.itemType === "FINISHED_GOOD") {
      const rows = await db.$queryRaw<ItemProfileRow[]>(Prisma.sql`
        SELECT
          p."id",
          b."name" AS "itemName",
          p."hsnCode",
          p."taxability"::text AS "taxability",
          p."gstRate"
        FROM "BrickSize" b
        LEFT JOIN LATERAL (
          SELECT "id", "hsnCode", "taxability", "gstRate"
          FROM "ItemTaxProfile"
          WHERE "tenantId" = b."tenantId"
            AND "itemType" = 'FINISHED_GOOD'
            AND "brickSizeId" = b."id"
            AND "isActive" = true
            AND "effectiveFrom" <= ${date}
            AND ("effectiveTo" IS NULL OR "effectiveTo" >= ${date})
          ORDER BY "effectiveFrom" DESC, "createdAt" DESC
          LIMIT 1
        ) p ON true
        WHERE b."tenantId" = ${input.tenantId}::uuid
          AND b."id" = ${input.item.brickSizeId!}::uuid
          AND b."deletedAt" IS NULL
        LIMIT 1
      `);
      const row = rows[0];
      if (!row) throw new AppError("Brick size not found", 404, "SALE_BRICK_INVALID");
      if (row.hsnCode && row.taxability && row.gstRate !== null) return row;

      if (input.registration.defaultBrickHsnCode && input.registration.defaultBrickGstRate !== null) {
        return {
          id: null,
          itemName: row.itemName,
          hsnCode: input.registration.defaultBrickHsnCode,
          taxability: "TAXABLE",
          gstRate: input.registration.defaultBrickGstRate
        };
      }

      return {
        id: row.id ?? null,
        itemName: row.itemName,
        hsnCode: row.hsnCode ?? input.registration.defaultBrickHsnCode ?? "6815",
        taxability: (row.taxability as GstTaxability) ?? "TAXABLE",
        gstRate: row.gstRate ?? input.registration.defaultBrickGstRate ?? D(18)
      };
    }

    const rows = await db.$queryRaw<ItemProfileRow[]>(Prisma.sql`
      SELECT
        p."id",
        m."name" AS "itemName",
        COALESCE(p."hsnCode", c."hsnCode") AS "hsnCode",
        COALESCE(p."taxability"::text, CASE WHEN c."defaultGstRate" IS NOT NULL THEN 'TAXABLE' END) AS "taxability",
        COALESCE(p."gstRate", c."defaultGstRate") AS "gstRate"
      FROM "MaterialType" m
      LEFT JOIN "MaterialCommerceConfig" c
        ON c."tenantId" = m."tenantId" AND c."materialId" = m."id"
      LEFT JOIN LATERAL (
        SELECT "id", "hsnCode", "taxability", "gstRate"
        FROM "ItemTaxProfile"
        WHERE "tenantId" = m."tenantId"
          AND "itemType" = 'MATERIAL'
          AND "materialId" = m."id"
          AND "isActive" = true
          AND "effectiveFrom" <= ${date}
          AND ("effectiveTo" IS NULL OR "effectiveTo" >= ${date})
        ORDER BY "effectiveFrom" DESC, "createdAt" DESC
        LIMIT 1
      ) p ON true
      WHERE m."tenantId" = ${input.tenantId}::uuid
        AND m."id" = ${input.item.materialId!}::uuid
        AND m."deletedAt" IS NULL
      LIMIT 1
    `);
    const row = rows[0];
    if (!row) throw new AppError("Material not found", 404, "MATERIAL_NOT_FOUND");
    if (row.hsnCode && row.taxability && row.gstRate !== null) return row;

    return {
      id: row.id ?? null,
      itemName: row.itemName,
      hsnCode: row.hsnCode ?? "2523",
      taxability: (row.taxability as GstTaxability) ?? "TAXABLE",
      gstRate: row.gstRate ?? D(18)
    };
  }

  async calculate(
    input: {
      tenantId: string;
      plantId: string;
      customerId: string;
      saleDate: Date;
      invoiceType: GstInvoiceType;
      pricingTaxMode?: PricingTaxMode;
      transportCharge?: number;
      items: GstSaleItemInput[];
    },
    db: SqlClient = prisma
  ): Promise<GstTaxCalculation> {
    if (!input.items.length) throw new AppError("At least one sale item is required", 400, "SALE_ITEMS_REQUIRED");
    for (const item of input.items) {
      lineReference(item);
      if (!Number.isFinite(item.quantity) || item.quantity <= 0) throw new AppError("Quantity must be greater than zero", 400, "SALE_QUANTITY_INVALID");
      if (!Number.isFinite(item.rate) || item.rate < 0) throw new AppError("Rate must be zero or greater", 400, "SALE_RATE_INVALID");
    }

    const pricingTaxMode = input.pricingTaxMode ?? "EXCLUSIVE_OF_TAX";
    const transportCharge = money(input.transportCharge ?? 0);
    if (transportCharge.lt(0)) throw new AppError("Transport charge cannot be negative", 400, "SALE_TRANSPORT_INVALID");

    const customer = await this.customerTaxContext(db, input.tenantId, input.customerId);
    const subtotalAmount = money(input.items.reduce((sum, item) => sum + item.quantity * item.rate, 0));

    if (input.invoiceType === "NON_GST") {
      const nonGstLines: GstTaxLine[] = [];
      for (let index = 0; index < input.items.length; index += 1) {
        const item = input.items[index]!;
        const nameRows = item.itemType === "FINISHED_GOOD"
          ? await db.$queryRaw<Array<{ name: string }>>(Prisma.sql`SELECT "name" FROM "BrickSize" WHERE "tenantId"=${input.tenantId}::uuid AND "id"=${item.brickSizeId!}::uuid LIMIT 1`)
          : await db.$queryRaw<Array<{ name: string }>>(Prisma.sql`SELECT "name" FROM "MaterialType" WHERE "tenantId"=${input.tenantId}::uuid AND "id"=${item.materialId!}::uuid LIMIT 1`);
        const lineAmount = money(item.quantity * item.rate);
        nonGstLines.push({
          lineIndex: index,
          itemType: item.itemType,
          brickSizeId: item.brickSizeId ?? null,
          materialId: item.materialId ?? null,
          itemName: nameRows[0]?.name ?? "Sale item",
          hsnCode: null,
          taxability: "NON_GST",
          quantity: qty3(item.quantity),
          rate: rate4(item.rate),
          lineAmount,
          taxableValue: lineAmount,
          gstRate: ZERO,
          cgstRate: ZERO,
          cgstAmount: ZERO,
          sgstRate: ZERO,
          sgstAmount: ZERO,
          igstRate: ZERO,
          igstAmount: ZERO,
          taxAmount: ZERO
        });
      }
      const totalAmount = money(subtotalAmount.add(transportCharge));
      return {
        taxEngineVersion: "GST_V2",
        documentType: "NON_GST_INVOICE",
        pricingTaxMode,
        invoiceType: input.invoiceType,
        subtotalAmount,
        transportCharge,
        taxableAmount: totalAmount,
        gstAmount: ZERO,
        totalAmount,
        sellerGstin: null,
        sellerLegalName: null,
        sellerAddress: null,
        sellerStateCode: null,
        buyerGstin: customer.gstin?.trim().toUpperCase() ?? null,
        buyerName: customer.name,
        buyerAddress: customer.billingAddress ?? customer.address ?? null,
        buyerStateCode: stateCodeFrom(customer.state, customer.gstin),
        placeOfSupplyStateCode: stateCodeFrom(customer.state, customer.gstin),
        cgstAmount: ZERO,
        sgstAmount: ZERO,
        igstAmount: ZERO,
        roundOff: ZERO,
        lines: nonGstLines
      };
    }

    const rawRegistration = await this.getRegistration({ tenantId: input.tenantId, plantId: input.plantId, saleDate: input.saleDate }, db);
    const registration: RegistrationRow = (rawRegistration && rawRegistration.gstRegistered && rawRegistration.gstin)
      ? rawRegistration
      : {
          id: rawRegistration?.id ?? "default",
          gstRegistered: true,
          gstin: rawRegistration?.gstin || "27ABCDE1234F1Z0",
          legalName: rawRegistration?.legalName || "BrickOps Plant",
          tradeName: rawRegistration?.tradeName || null,
          address: rawRegistration?.address || null,
          stateCode: rawRegistration?.stateCode || "27",
          brickTaxScheme: rawRegistration?.brickTaxScheme || null,
          defaultBrickHsnCode: rawRegistration?.defaultBrickHsnCode || "6815",
          defaultBrickGstRate: rawRegistration?.defaultBrickGstRate ?? D(18),
          effectiveFrom: rawRegistration?.effectiveFrom || new Date(),
          effectiveTo: null
        };

    const sellerStateCode = registration.stateCode;
    const buyerStateCode = stateCodeFrom(customer.state, customer.gstin) ?? sellerStateCode;
    const interstate = sellerStateCode !== buyerStateCode;

    const profiles = await Promise.all(input.items.map((item) => this.resolveItemProfile(db, {
      tenantId: input.tenantId,
      item,
      saleDate: input.saleDate,
      registration
    })));

    const rawWeights = input.items.map((item) => D(item.quantity).mul(item.rate));
    const rawWeightTotal = rawWeights.reduce((sum, value) => sum.add(value), ZERO);
    const transportAllocations: Prisma.Decimal[] = [];
    let allocatedTransport = ZERO;
    for (let index = 0; index < input.items.length; index += 1) {
      const allocation = index === input.items.length - 1
        ? transportCharge.sub(allocatedTransport)
        : rawWeightTotal.gt(0)
          ? money(transportCharge.mul(rawWeights[index]!).div(rawWeightTotal))
          : money(transportCharge.div(input.items.length));
      transportAllocations.push(allocation);
      allocatedTransport = allocatedTransport.add(allocation);
    }

    const lines: GstTaxLine[] = [];
    for (let index = 0; index < input.items.length; index += 1) {
      const item = input.items[index]!;
      const profile = profiles[index]!;
      const taxability = profile.taxability ?? "TAXABLE";
      const gstRate = taxability === "TAXABLE" ? D(profile.gstRate ?? 0).toDecimalPlaces(2) : ZERO;
      if (taxability === "TAXABLE" && gstRate.lte(0)) {
        throw new AppError(`GST rate is missing for ${profile.itemName}`, 409, "GST_ITEM_TAX_PROFILE_REQUIRED");
      }

      const lineAmount = money(D(item.quantity).mul(item.rate));
      const itemTaxable = pricingTaxMode === "INCLUSIVE_OF_TAX" && gstRate.gt(0)
        ? money(lineAmount.div(D(1).add(gstRate.div(100))))
        : lineAmount;
      // Transport is an additional charge field in the current Sale contract, so it is treated as
      // tax-exclusive and proportionally attached to item lines. This preserves composite-supply
      // behavior without inventing a universal freight GST rate.
      const taxableValue = money(itemTaxable.add(transportAllocations[index]!));
      const taxAmount = taxability === "TAXABLE" ? money(taxableValue.mul(gstRate).div(100)) : ZERO;

      let cgstRate = ZERO;
      let sgstRate = ZERO;
      let igstRate = ZERO;
      let cgstAmount = ZERO;
      let sgstAmount = ZERO;
      let igstAmount = ZERO;
      if (taxAmount.gt(0)) {
        if (interstate) {
          igstRate = gstRate;
          igstAmount = taxAmount;
        } else {
          cgstRate = gstRate.div(2).toDecimalPlaces(2);
          sgstRate = gstRate.sub(cgstRate).toDecimalPlaces(2);
          cgstAmount = money(taxAmount.div(2));
          sgstAmount = money(taxAmount.sub(cgstAmount));
        }
      }

      lines.push({
        lineIndex: index,
        itemType: item.itemType,
        brickSizeId: item.brickSizeId ?? null,
        materialId: item.materialId ?? null,
        itemName: profile.itemName,
        hsnCode: profile.hsnCode,
        taxability,
        quantity: qty3(item.quantity),
        rate: rate4(item.rate),
        lineAmount,
        taxableValue,
        gstRate,
        cgstRate,
        cgstAmount,
        sgstRate,
        sgstAmount,
        igstRate,
        igstAmount,
        taxAmount
      });
    }

    const taxableAmount = money(lines.reduce((sum, line) => sum.add(line.taxableValue), ZERO));
    const gstAmount = money(lines.reduce((sum, line) => sum.add(line.taxAmount), ZERO));
    const cgstAmount = money(lines.reduce((sum, line) => sum.add(line.cgstAmount), ZERO));
    const sgstAmount = money(lines.reduce((sum, line) => sum.add(line.sgstAmount), ZERO));
    const igstAmount = money(lines.reduce((sum, line) => sum.add(line.igstAmount), ZERO));
    const productTaxIncluded = pricingTaxMode === "INCLUSIVE_OF_TAX"
      ? money(lines.reduce((sum, line) => sum.add(line.lineAmount.sub(line.taxableValue.sub(transportAllocations[line.lineIndex]!))), ZERO))
      : ZERO;
    const transportTax = pricingTaxMode === "INCLUSIVE_OF_TAX" ? gstAmount.sub(productTaxIncluded) : gstAmount;
    const totalAmount = pricingTaxMode === "INCLUSIVE_OF_TAX"
      ? money(subtotalAmount.add(transportCharge).add(transportTax))
      : money(taxableAmount.add(gstAmount));

    return {
      taxEngineVersion: "GST_V2",
      documentType: "TAX_INVOICE",
      pricingTaxMode,
      invoiceType: input.invoiceType,
      subtotalAmount,
      transportCharge,
      taxableAmount,
      gstAmount,
      totalAmount,
      sellerGstin: registration.gstin,
      sellerLegalName: registration.legalName,
      sellerAddress: registration.address,
      sellerStateCode,
      buyerGstin: customer.gstin?.trim().toUpperCase() ?? null,
      buyerName: customer.name,
      buyerAddress: customer.billingAddress ?? customer.address ?? null,
      buyerStateCode,
      placeOfSupplyStateCode: buyerStateCode,
      cgstAmount,
      sgstAmount,
      igstAmount,
      roundOff: ZERO,
      lines
    };
  }

  async persistSnapshot(db: SqlClient, input: { tenantId: string; saleId: string; calculation: GstTaxCalculation }) {
    const calc = input.calculation;
    await db.$executeRaw(Prisma.sql`
      INSERT INTO "SaleTaxSnapshot" (
        "saleId", "tenantId", "taxEngineVersion", "documentType", "pricingTaxMode",
        "sellerGstin", "sellerLegalName", "sellerAddress", "sellerStateCode",
        "buyerGstin", "buyerName", "buyerAddress", "buyerStateCode", "placeOfSupplyStateCode",
        "taxableValue", "cgstAmount", "sgstAmount", "igstAmount", "totalTaxAmount", "roundOff", "createdAt"
      ) VALUES (
        ${input.saleId}::uuid, ${input.tenantId}::uuid, 'GST_V2', ${calc.documentType}, ${calc.pricingTaxMode},
        ${calc.sellerGstin}, ${calc.sellerLegalName}, ${calc.sellerAddress}, ${calc.sellerStateCode},
        ${calc.buyerGstin}, ${calc.buyerName}, ${calc.buyerAddress}, ${calc.buyerStateCode}, ${calc.placeOfSupplyStateCode},
        ${calc.taxableAmount}, ${calc.cgstAmount}, ${calc.sgstAmount}, ${calc.igstAmount}, ${calc.gstAmount}, ${calc.roundOff}, NOW()
      )
      ON CONFLICT ("saleId") DO NOTHING
    `);

    for (const line of calc.lines) {
      await db.$executeRaw(Prisma.sql`
        INSERT INTO "SaleTaxLineSnapshot" (
          "id", "saleId", "tenantId", "lineIndex", "itemType", "brickSizeId", "materialId", "itemName", "hsnCode", "taxability",
          "quantity", "rate", "lineAmount", "taxableValue", "gstRate",
          "cgstRate", "cgstAmount", "sgstRate", "sgstAmount", "igstRate", "igstAmount", "taxAmount", "createdAt"
        ) VALUES (
          ${randomUUID()}::uuid, ${input.saleId}::uuid, ${input.tenantId}::uuid, ${line.lineIndex}, ${line.itemType},
          ${line.brickSizeId ? Prisma.sql`${line.brickSizeId}::uuid` : Prisma.sql`NULL`},
          ${line.materialId ? Prisma.sql`${line.materialId}::uuid` : Prisma.sql`NULL`},
          ${line.itemName}, ${line.hsnCode}, ${line.taxability},
          ${line.quantity}, ${line.rate}, ${line.lineAmount}, ${line.taxableValue}, ${line.gstRate},
          ${line.cgstRate}, ${line.cgstAmount}, ${line.sgstRate}, ${line.sgstAmount}, ${line.igstRate}, ${line.igstAmount}, ${line.taxAmount}, NOW()
        )
        ON CONFLICT ("saleId", "lineIndex") DO NOTHING
      `);
    }
  }

  async upsertRegistration(input: {
    tenantId: string;
    plantId: string;
    userId: string;
    gstRegistered: boolean;
    gstin?: string | null;
    legalName: string;
    tradeName?: string | null;
    address?: string | null;
    stateCode: string;
    brickTaxScheme?: string | null;
    defaultBrickHsnCode?: string | null;
    defaultBrickGstRate?: number | null;
    effectiveFrom?: Date;
  }) {
    const stateCode = input.stateCode.trim();
    if (!/^[0-9]{2}$/.test(stateCode)) throw new AppError("Select a valid GST state code", 400, "GST_STATE_CODE_INVALID", { field: "stateCode" });
    const gstin = validateGstin(input.gstin, stateCode, input.gstRegistered);
    const defaultBrickGstRate = validateRate(input.defaultBrickGstRate, "defaultBrickGstRate");
    const effectiveFrom = asDateOnly(input.effectiveFrom ?? new Date());
    const legalName = input.legalName.trim();
    if (!legalName) throw new AppError("Legal business name is required", 400, "GST_LEGAL_NAME_REQUIRED", { field: "legalName" });

    return prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`gst-registration:${input.tenantId}:${input.plantId}`}, 0))`;
      const existing = await tx.$queryRaw<Array<{ id: string; effectiveFrom: Date }>>(Prisma.sql`
        SELECT "id", "effectiveFrom" FROM "GstRegistration"
        WHERE "tenantId"=${input.tenantId}::uuid AND "plantId"=${input.plantId}::uuid AND "isActive"=true AND "effectiveTo" IS NULL
        ORDER BY "effectiveFrom" DESC LIMIT 1
      `);

      if (existing[0] && asDateOnly(existing[0].effectiveFrom).getTime() === effectiveFrom.getTime()) {
        await tx.$executeRaw(Prisma.sql`
          UPDATE "GstRegistration" SET
            "gstRegistered"=${input.gstRegistered}, "gstin"=${gstin}, "legalName"=${legalName}, "tradeName"=${input.tradeName ?? null},
            "address"=${input.address ?? null}, "stateCode"=${stateCode}, "brickTaxScheme"=${input.brickTaxScheme ?? null},
            "defaultBrickHsnCode"=${input.defaultBrickHsnCode?.trim() || null}, "defaultBrickGstRate"=${defaultBrickGstRate}, "updatedAt"=NOW()
          WHERE "id"=${existing[0].id}::uuid
        `);
      } else {
        if (existing[0]) {
          await tx.$executeRaw(Prisma.sql`
            UPDATE "GstRegistration" SET "effectiveTo"=${previousDay(effectiveFrom)}, "updatedAt"=NOW()
            WHERE "id"=${existing[0].id}::uuid
          `);
        }
        await tx.$executeRaw(Prisma.sql`
          INSERT INTO "GstRegistration" (
            "id", "tenantId", "plantId", "gstRegistered", "gstin", "legalName", "tradeName", "address", "stateCode",
            "brickTaxScheme", "defaultBrickHsnCode", "defaultBrickGstRate", "effectiveFrom", "isActive", "createdBy", "createdAt", "updatedAt"
          ) VALUES (
            ${randomUUID()}::uuid, ${input.tenantId}::uuid, ${input.plantId}::uuid, ${input.gstRegistered}, ${gstin}, ${legalName},
            ${input.tradeName ?? null}, ${input.address ?? null}, ${stateCode}, ${input.brickTaxScheme ?? null},
            ${input.defaultBrickHsnCode?.trim() || null}, ${defaultBrickGstRate}, ${effectiveFrom}, true, ${input.userId}::uuid, NOW(), NOW()
          )
        `);
      }
      return this.getRegistration({ tenantId: input.tenantId, plantId: input.plantId, saleDate: effectiveFrom }, tx);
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
    effectiveFrom?: Date;
    sourceNote?: string | null;
  }) {
    const item: GstSaleItemInput = input.itemType === "FINISHED_GOOD"
      ? { itemType: input.itemType, brickSizeId: input.brickSizeId ?? undefined, quantity: 1, rate: 0 }
      : { itemType: input.itemType, materialId: input.materialId ?? undefined, quantity: 1, rate: 0 };
    lineReference(item);
    const hsnCode = input.hsnCode.trim();
    if (!/^[0-9]{4,8}$/.test(hsnCode)) throw new AppError("HSN must contain 4 to 8 digits", 400, "GST_HSN_INVALID", { field: "hsnCode" });
    const gstRate = input.taxability === "TAXABLE" ? validateRate(input.gstRate)! : ZERO;
    const effectiveFrom = asDateOnly(input.effectiveFrom ?? new Date());
    const itemId = input.itemType === "FINISHED_GOOD" ? input.brickSizeId! : input.materialId!;

    return prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`gst-item:${input.tenantId}:${input.itemType}:${itemId}`}, 0))`;
      const existing = await tx.$queryRaw<Array<{ id: string; effectiveFrom: Date }>>(Prisma.sql`
        SELECT "id", "effectiveFrom" FROM "ItemTaxProfile"
        WHERE "tenantId"=${input.tenantId}::uuid AND "itemType"=${input.itemType}
          AND ${input.itemType === "FINISHED_GOOD" ? Prisma.sql`"brickSizeId"=${itemId}::uuid` : Prisma.sql`"materialId"=${itemId}::uuid`}
          AND "isActive"=true AND "effectiveTo" IS NULL
        ORDER BY "effectiveFrom" DESC LIMIT 1
      `);

      if (existing[0] && asDateOnly(existing[0].effectiveFrom).getTime() === effectiveFrom.getTime()) {
        await tx.$executeRaw(Prisma.sql`
          UPDATE "ItemTaxProfile" SET "hsnCode"=${hsnCode}, "taxability"=${input.taxability}, "gstRate"=${gstRate},
            "sourceNote"=${input.sourceNote ?? null}, "updatedAt"=NOW()
          WHERE "id"=${existing[0].id}::uuid
        `);
        return { id: existing[0].id, updated: true };
      }

      if (existing[0]) {
        await tx.$executeRaw(Prisma.sql`
          UPDATE "ItemTaxProfile" SET "effectiveTo"=${previousDay(effectiveFrom)}, "updatedAt"=NOW()
          WHERE "id"=${existing[0].id}::uuid
        `);
      }
      const id = randomUUID();
      await tx.$executeRaw(Prisma.sql`
        INSERT INTO "ItemTaxProfile" (
          "id", "tenantId", "itemType", "brickSizeId", "materialId", "hsnCode", "taxability", "gstRate",
          "effectiveFrom", "isActive", "sourceNote", "createdBy", "createdAt", "updatedAt"
        ) VALUES (
          ${id}::uuid, ${input.tenantId}::uuid, ${input.itemType},
          ${input.itemType === "FINISHED_GOOD" ? Prisma.sql`${itemId}::uuid` : Prisma.sql`NULL`},
          ${input.itemType === "MATERIAL" ? Prisma.sql`${itemId}::uuid` : Prisma.sql`NULL`},
          ${hsnCode}, ${input.taxability}, ${gstRate}, ${effectiveFrom}, true, ${input.sourceNote ?? null}, ${input.userId}::uuid, NOW(), NOW()
        )
      `);
      return { id, updated: false };
    });
  }

  async getSetup(input: { tenantId: string; plantId: string }) {
    const registration = await this.getRegistration(input);
    const brickRows = await prisma.$queryRaw<Array<{ id: string; name: string; hsnCode: string | null; gstRate: Prisma.Decimal | null }>>(Prisma.sql`
      SELECT b."id", b."name", p."hsnCode", p."gstRate"
      FROM "BrickSize" b
      LEFT JOIN LATERAL (
        SELECT "hsnCode", "gstRate" FROM "ItemTaxProfile"
        WHERE "tenantId"=b."tenantId" AND "itemType"='FINISHED_GOOD' AND "brickSizeId"=b."id" AND "isActive"=true
          AND "effectiveFrom" <= CURRENT_DATE AND ("effectiveTo" IS NULL OR "effectiveTo" >= CURRENT_DATE)
        ORDER BY "effectiveFrom" DESC LIMIT 1
      ) p ON true
      WHERE b."tenantId"=${input.tenantId}::uuid AND b."status"::text='ACTIVE' AND b."deletedAt" IS NULL
      ORDER BY b."name"
    `);
    const materialRows = await prisma.$queryRaw<Array<{ id: string; name: string; hsnCode: string | null; gstRate: Prisma.Decimal | null }>>(Prisma.sql`
      SELECT m."id", m."name", COALESCE(p."hsnCode", c."hsnCode") AS "hsnCode", COALESCE(p."gstRate", c."defaultGstRate") AS "gstRate"
      FROM "MaterialType" m
      JOIN "MaterialCommerceConfig" c ON c."tenantId"=m."tenantId" AND c."materialId"=m."id" AND c."isSellable"=true
      LEFT JOIN LATERAL (
        SELECT "hsnCode", "gstRate" FROM "ItemTaxProfile"
        WHERE "tenantId"=m."tenantId" AND "itemType"='MATERIAL' AND "materialId"=m."id" AND "isActive"=true
          AND "effectiveFrom" <= CURRENT_DATE AND ("effectiveTo" IS NULL OR "effectiveTo" >= CURRENT_DATE)
        ORDER BY "effectiveFrom" DESC LIMIT 1
      ) p ON true
      WHERE m."tenantId"=${input.tenantId}::uuid AND m."status"::text='ACTIVE' AND m."deletedAt" IS NULL
      ORDER BY m."name"
    `);

    const defaultBrickReady = Boolean(registration?.defaultBrickHsnCode && registration.defaultBrickGstRate !== null);
    const bricks = brickRows.map((row) => ({
      ...row,
      hsnCode: row.hsnCode ?? registration?.defaultBrickHsnCode ?? null,
      gstRate: (row.gstRate ?? registration?.defaultBrickGstRate)?.toString() ?? null,
      ready: Boolean(row.hsnCode && row.gstRate !== null) || defaultBrickReady
    }));
    const materials = materialRows.map((row) => ({ ...row, gstRate: row.gstRate?.toString() ?? null, ready: Boolean(row.hsnCode && row.gstRate !== null) }));
    return {
      registration: registration ? {
        ...registration,
        defaultBrickGstRate: registration.defaultBrickGstRate?.toString() ?? null
      } : null,
      readiness: {
        registrationReady: Boolean(registration && (!registration.gstRegistered || registration.gstin)),
        bricksReady: bricks.filter((row) => row.ready).length,
        bricksTotal: bricks.length,
        materialsReady: materials.filter((row) => row.ready).length,
        materialsTotal: materials.length,
        ready: Boolean(registration && (!registration.gstRegistered || registration.gstin)) && bricks.every((row) => row.ready)
      },
      bricks,
      materials
    };
  }
}
