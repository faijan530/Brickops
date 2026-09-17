import { apiRequest } from '@/core/api/client';

export type PaymentMethod = 'CASH' | 'UPI' | 'BANK_TRANSFER' | 'CHEQUE';
export type InvoiceType = 'GST' | 'NON_GST';
export type PricingTaxMode = 'EXCLUSIVE_OF_TAX' | 'INCLUSIVE_OF_TAX';
export type GstTaxability = 'TAXABLE' | 'EXEMPT' | 'NIL_RATED' | 'NON_GST';
export type GstDocumentType = 'TAX_INVOICE' | 'BILL_OF_SUPPLY' | 'NON_GST_INVOICE';

export type FinishedGoodSaleItemInput = {
  itemType?: 'FINISHED_GOOD';
  brickSizeId: string;
  quantity: number;
  rate: number;
};
export type MaterialSaleItemInput = {
  itemType: 'MATERIAL';
  materialId: string;
  quantity: number;
  rate: number;
};
export type SaleItemInput = FinishedGoodSaleItemInput | MaterialSaleItemInput;

export type SalePayload = {
  plantId: string;
  customerId: string;
  salesDate: string;
  notes?: string;
  transportNotes?: string;
  idempotencyKey: string;
  invoiceType: InvoiceType;
  pricingTaxMode?: PricingTaxMode;
  receivedAmount?: number;
  transportCharge?: number;
  items: SaleItemInput[];
  paymentMethod?: PaymentMethod;
  cashierId?: string;
  useAdvance?: boolean;
};

export type GstTaxPreviewRequest = {
  plantId: string;
  customerId: string;
  salesDate: string;
  invoiceType: InvoiceType;
  pricingTaxMode: PricingTaxMode;
  transportCharge?: number;
  items: SaleItemInput[];
};

export type GstTaxLine = {
  lineIndex: number;
  itemType: 'FINISHED_GOOD' | 'MATERIAL';
  brickSizeId: string | null;
  materialId: string | null;
  itemName: string;
  hsnCode: string | null;
  taxability: GstTaxability;
  quantity: string | number;
  rate: string | number;
  lineAmount: string | number;
  taxableValue: string | number;
  gstRate: string | number;
  cgstRate: string | number;
  cgstAmount: string | number;
  sgstRate: string | number;
  sgstAmount: string | number;
  igstRate: string | number;
  igstAmount: string | number;
  taxAmount: string | number;
};

export type GstTaxPreview = {
  taxEngineVersion: 'GST_V2';
  documentType: GstDocumentType;
  pricingTaxMode: PricingTaxMode;
  invoiceType: InvoiceType;
  subtotalAmount: string | number;
  transportCharge: string | number;
  taxableAmount: string | number;
  gstAmount: string | number;
  totalAmount: string | number;
  sellerGstin: string | null;
  sellerLegalName: string | null;
  sellerAddress: string | null;
  sellerStateCode: string | null;
  buyerGstin: string | null;
  buyerName: string | null;
  buyerAddress: string | null;
  buyerStateCode: string | null;
  placeOfSupplyStateCode: string | null;
  cgstAmount: string | number;
  sgstAmount: string | number;
  igstAmount: string | number;
  roundOff: string | number;
  lines: GstTaxLine[];
};

export type GstRegistration = {
  id?: string;
  gstRegistered: boolean;
  gstin: string | null;
  legalName: string;
  tradeName: string | null;
  address: string | null;
  stateCode: string;
  brickTaxScheme: string | null;
  defaultBrickHsnCode: string | null;
  defaultBrickGstRate: string | null;
  effectiveFrom?: string;
  effectiveTo?: string | null;
};

export type GstSetupItem = {
  id: string;
  name: string;
  hsnCode: string | null;
  gstRate: string | null;
  taxability?: GstTaxability | null;
  effectiveFrom?: string | null;
  sourceNote?: string | null;
  ready: boolean;
};

export type GstSetup = {
  registration: GstRegistration | null;
  readiness: {
    registrationReady: boolean;
    bricksReady: number;
    bricksTotal: number;
    materialsReady: number;
    materialsTotal: number;
    ready: boolean;
    gstBillingReady?: boolean;
    warnings?: string[];
  };
  bricks: GstSetupItem[];
  materials: GstSetupItem[];
};

export type GstRegistrationPayload = {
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
};

export type GstItemProfilePayload = {
  itemType: 'FINISHED_GOOD' | 'MATERIAL';
  brickSizeId?: string | null;
  materialId?: string | null;
  hsnCode: string;
  taxability: GstTaxability;
  gstRate: number;
  effectiveFrom?: string;
  sourceNote?: string | null;
};

export type SaleTaxSnapshot = {
  saleId: string;
  taxEngineVersion: string;
  documentType: GstDocumentType;
  pricingTaxMode: PricingTaxMode;
  sellerGstin: string | null;
  sellerLegalName: string | null;
  sellerAddress: string | null;
  sellerStateCode: string | null;
  sellerBusinessName?: string | null;
  sellerPhone?: string | null;
  sellerEmail?: string | null;
  sellerState?: string | null;
  sellerPostalCode?: string | null;
  invoiceTerms?: string | null;
  buyerGstin: string | null;
  buyerName: string | null;
  buyerAddress: string | null;
  buyerStateCode: string | null;
  buyerMobile?: string | null;
  buyerEmail?: string | null;
  buyerState?: string | null;
  buyerPostalCode?: string | null;
  placeOfSupplyStateCode: string | null;
  taxableValue: string | number;
  cgstAmount: string | number;
  sgstAmount: string | number;
  igstAmount: string | number;
  totalTaxAmount: string | number;
  roundOff: string | number;
  lines: Array<Record<string, unknown>>;
};

export type InvoiceProfile = {
  id: string | null;
  tenantId: string;
  plantId: string;
  businessName: string;
  legalName: string | null;
  addressLine1: string;
  addressLine2: string | null;
  city: string;
  district: string | null;
  state: string;
  stateCode: string | null;
  postalCode: string;
  phone: string | null;
  email: string | null;
  invoiceTerms: string | null;
  gstin: string | null;
  saved: boolean;
  readiness: { ready: boolean; missingRequired: string[] };
};

export type InvoiceProfilePayload = {
  plantId: string;
  businessName: string;
  legalName?: string | null;
  addressLine1: string;
  addressLine2?: string | null;
  city: string;
  district?: string | null;
  state: string;
  stateCode?: string | null;
  postalCode: string;
  phone?: string | null;
  email?: string | null;
  invoiceTerms?: string | null;
};

export type SaleMaterialOption = {
  materialId: string;
  name: string;
  unitId: string;
  unitName: string;
  unitCode: string;
  isSellable: boolean;
  defaultSaleRate: string | null;
  salesDescription: string | null;
  hsnCode: string | null;
  defaultGstRate: string | null;
  currentQuantity: string;
  averageUnitCost: string | null;
  inventoryValue: string | null;
  costMethod: string | null;
  isTrusted: boolean | null;
  costStatus: 'TRUSTED' | 'NEEDS_CONFIRMATION' | 'UNKNOWN';
};

export type Sale = {
  id: string;
  saleId?: string;
  plantId: string;
  customerId: string;
  invoiceNumber: string;
  invoiceType: InvoiceType;
  salesDate: string;
  subtotalAmount?: string | number;
  transportCharge?: string | number;
  taxableAmount?: string | number;
  gstAmount?: string | number;
  totalAmount: string | number;
  paidAmount?: string | number;
  dueAmount: string | number;
  salesStatus?: string;
  paymentStatus?: string;
  customerName?: string;
  customerMobile?: string;
  customerGstin?: string | null;
  taxSnapshot?: SaleTaxSnapshot | null;
  customer?: { id?: string; name: string; mobile?: string; gstin?: string | null; state?: string | null };
  plant?: { id?: string; name: string };
  items?: {
    id?: string;
    itemType?: 'FINISHED_GOOD' | 'MATERIAL';
    brickSizeId?: string | null;
    materialId?: string | null;
    unitId?: string | null;
    unitCode?: string | null;
    unitCodeSnapshot?: string | null;
    quantity: string | number;
    rate: string | number;
    amount: string | number;
    itemName?: string;
    itemNameSnapshot?: string;
    costUnitRateSnapshot?: string | number | null;
    costAmountSnapshot?: string | number | null;
    costTrustedSnapshot?: boolean;
    brickSize?: { name: string } | null;
  }[];
};

export type SaleList = {
  rows: Sale[];
  total: number;
  page: number;
  pageSize: number;
  summary: {
    salesRecords: number;
    totalBilling: string | number;
    totalReceived: string | number;
    totalDue: string | number;
  };
};

export type InvoiceList = {
  rows: Sale[];
  total: number;
  page: number;
  pageSize: number;
  summary: {
    invoiceRecords: number;
    totalInvoiced: string | number;
    collected: string | number;
    outstanding: string | number;
  };
};

export type CustomerOption = {
  id: string;
  name: string;
  mobile?: string;
  gstin?: string | null;
  state?: string | null;
  address?: string | null;
};
export type CashierOption = { id: string; isActive: boolean; user: { fullName: string } };
export type CustomerSummary = {
  customerId: string;
  currentOutstanding: string;
  availableAdvance?: string | null;
  totalSales?: string;
  totalReceived?: string;
};
export type FinishedStockAvailabilityRow = {
  brickSizeId: string;
  availableQuantity: string | number;
  damagedQuantity: string | number;
  updatedAt: string | null;
};

function q(p: Record<string, string | number | boolean | undefined>) {
  const s = new URLSearchParams();
  Object.entries(p).forEach(([k, v]) => {
    if (v !== undefined) s.set(k, String(v));
  });
  return s.toString() ? `?${s}` : '';
}

export const salesApi = {
  create: (p: SalePayload) =>
    apiRequest<any>('/sales', { method: 'POST', body: JSON.stringify(p), idempotencyKey: p.idempotencyKey }),
  taxPreview: (p: GstTaxPreviewRequest) =>
    apiRequest<GstTaxPreview>('/sales/tax-preview', { method: 'POST', body: JSON.stringify(p) }),
  gstSetup: (plantId: string) => apiRequest<GstSetup>(`/sales/gst/setup${q({ plantId })}`),
  saveGstRegistration: (p: GstRegistrationPayload) =>
    apiRequest<GstRegistration>('/sales/gst/registration', { method: 'PUT', body: JSON.stringify(p) }),
  saveItemTaxProfile: (p: GstItemProfilePayload) =>
    apiRequest<{ id: string; updated?: boolean }>('/sales/gst/item-profile', { method: 'PUT', body: JSON.stringify(p) }),
  invoiceProfile: (plantId: string) => apiRequest<InvoiceProfile>(`/invoices/profile${q({ plantId })}`),
  saveInvoiceProfile: (p: InvoiceProfilePayload) =>
    apiRequest<InvoiceProfile>('/invoices/profile', { method: 'PUT', body: JSON.stringify(p) }),
  list: (plantId?: string, salesStatus?: 'COMPLETED' | 'CANCELLED') =>
    apiRequest<SaleList>(`/sales${q({ plantId, salesStatus, page: 1, pageSize: 100 })}`),
  listAllWithCancelled: async (plantId?: string): Promise<SaleList> => {
    const [completedRes, cancelledRes] = await Promise.allSettled([
      apiRequest<SaleList>(`/sales${q({ plantId, salesStatus: 'COMPLETED', page: 1, pageSize: 100 })}`),
      apiRequest<SaleList>(`/sales${q({ plantId, salesStatus: 'CANCELLED', page: 1, pageSize: 100 })}`),
    ]);
    const fallbackSummary = { salesRecords: 0, totalBilling: 0, totalReceived: 0, totalDue: 0 };
    const completed = completedRes.status === 'fulfilled' ? completedRes.value : { rows: [], total: 0, page: 1, pageSize: 100, summary: fallbackSummary };
    const cancelled = cancelledRes.status === 'fulfilled' ? cancelledRes.value : { rows: [], total: 0, page: 1, pageSize: 100, summary: fallbackSummary };

    const map = new Map<string, Sale>();
    (completed.rows ?? []).forEach((r) => map.set(r.id, r));
    (cancelled.rows ?? []).forEach((r) => map.set(r.id, r));
    const mergedRows = Array.from(map.values()).sort((a, b) => {
      const da = new Date(a.salesDate || 0).getTime();
      const db = new Date(b.salesDate || 0).getTime();
      return db - da;
    });

    return {
      rows: mergedRows,
      total: mergedRows.length,
      page: 1,
      pageSize: 100,
      summary: completed.summary ?? fallbackSummary,
    };
  },
  get: (id: string) => apiRequest<Sale>(`/sales/${id}`),
  cancel: (id: string, key: string) =>
    apiRequest<any>(`/sales/${id}/cancel`, {
      method: 'POST',
      body: JSON.stringify({ idempotencyKey: key }),
      idempotencyKey: key,
    }),
  invoice: (saleId: string) => apiRequest<any>(`/invoices/${saleId}`),
  invoices: (plantId?: string) => apiRequest<InvoiceList>(`/invoices${q({ plantId, page: 1, pageSize: 100 })}`),
  ledger: (saleId: string) => apiRequest<SaleList>(`/sales-ledger/${saleId}?page=1&pageSize=100`),
  customers: () => apiRequest<CustomerOption[]>('/customers'),
  customerSummary: (customerId: string) => apiRequest<CustomerSummary | null>(`/customer-summary/${customerId}`),
  cashiers: (plantId?: string) => apiRequest<CashierOption[]>(`/cashiers${q({ plantId })}`),
  finishedStockAvailability: (plantId: string, brickSizeIds: string[]) =>
    apiRequest<FinishedStockAvailabilityRow[]>(
      `/finished-stock/availability?plantId=${encodeURIComponent(plantId)}&brickSizeIds=${encodeURIComponent(brickSizeIds.join(','))}`,
    ),
  materialOptions: (plantId: string, includeNonSellable = false) =>
    apiRequest<SaleMaterialOption[]>(`/sales/materials/options${q({ plantId, includeNonSellable })}`),
  updateMaterialConfig: (
    materialId: string,
    p: {
      isSellable: boolean;
      defaultSaleRate?: number | null;
      salesDescription?: string | null;
      hsnCode?: string | null;
      defaultGstRate?: number | null;
    },
  ) => apiRequest<any>(`/sales/materials/${materialId}/config`, { method: 'PATCH', body: JSON.stringify(p) }),
  setMaterialValuationBaseline: (materialId: string, p: { plantId: string; unitCost: number; reason: string }) =>
    apiRequest<any>(`/sales/materials/${materialId}/valuation-baseline`, { method: 'PATCH', body: JSON.stringify(p) }),
};