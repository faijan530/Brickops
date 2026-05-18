export interface MasterEntityBase {
  id: string;
  createdAt: string;
  updatedAt: string;
  status: "ACTIVE" | "INACTIVE";
}

export interface BrickSizeDto extends MasterEntityBase {
  name: string;
  sizeLabel: string;
  description?: string | null;
}

export interface UnitDto extends MasterEntityBase {
  name: string;
  code: string;
}

export interface MaterialDto extends MasterEntityBase {
  name: string;
  description?: string | null;
  unitId: string;
  unit?: UnitDto;
}

export interface ExpenseCategoryDto extends MasterEntityBase {
  name: string;
  description?: string | null;
}

export interface CustomerDto extends MasterEntityBase {
  name: string;
  mobile?: string | null;
  gstin?: string | null;
  address?: string | null;
  district?: string | null;
  state?: string | null;
  deliveryNotes?: string | null;
  transportNotes?: string | null;
  creditLimit?: string | null;
  notes?: string | null;
  accountSummary?: {
    totalSales: string;
    totalReceived: string;
    currentOutstanding: string;
    lastPaymentDate?: string | null;
    lastSaleDate?: string | null;
  } | null;
}

export interface VendorDto extends MasterEntityBase {
  name: string;
  mobile?: string | null;
  gstin?: string | null;
  address?: string | null;
}

export interface MasterSyncSnapshot {
  bricks: BrickSizeDto[];
  units: UnitDto[];
  materials: MaterialDto[];
  expenseCategories: ExpenseCategoryDto[];
  customers: CustomerDto[];
  vendors: VendorDto[];
}

export interface MasterSyncVersion {
  version: string;
  generatedAt: string;
}
