import type { PaymentMethod } from './api';

export function isValidAmount(value: number): boolean {
  return Number.isFinite(value) && value > 0;
}

export type CategoryIconName =
  | 'Fuel'
  | 'Zap'
  | 'Wrench'
  | 'Utensils'
  | 'Coffee'
  | 'Truck'
  | 'Package'
  | 'HardHat'
  | 'Building2'
  | 'FileText'
  | 'Layers'
  | 'Droplets'
  | 'Receipt';

export interface CategoryVisual {
  iconName: CategoryIconName;
  bgColor: string;
  textColor: string;
  icon: string; // Deprecated fallback
}

const CATEGORY_VISUALS: Record<
  string,
  { iconName: CategoryIconName; bgColor: string; textColor: string }
> = {
  diesel: { iconName: 'Fuel', bgColor: '#FEF3C7', textColor: '#B45309' },
  fuel: { iconName: 'Fuel', bgColor: '#FEF3C7', textColor: '#B45309' },
  petrol: { iconName: 'Fuel', bgColor: '#FEF3C7', textColor: '#B45309' },
  electricity: { iconName: 'Zap', bgColor: '#EFF6FF', textColor: '#2563EB' },
  power: { iconName: 'Zap', bgColor: '#EFF6FF', textColor: '#2563EB' },
  repairs: { iconName: 'Wrench', bgColor: '#FEE2E2', textColor: '#DC2626' },
  maintenance: { iconName: 'Wrench', bgColor: '#FEE2E2', textColor: '#DC2626' },
  food: { iconName: 'Utensils', bgColor: '#ECFDF5', textColor: '#047857' },
  tea: { iconName: 'Coffee', bgColor: '#ECFDF5', textColor: '#047857' },
  snacks: { iconName: 'Utensils', bgColor: '#ECFDF5', textColor: '#047857' },
  transport: { iconName: 'Truck', bgColor: '#F3E8FF', textColor: '#7E22CE' },
  freight: { iconName: 'Truck', bgColor: '#F3E8FF', textColor: '#7E22CE' },
  loading: { iconName: 'Package', bgColor: '#F3E8FF', textColor: '#7E22CE' },
  labour: { iconName: 'HardHat', bgColor: '#E0F2FE', textColor: '#0369A1' },
  wages: { iconName: 'HardHat', bgColor: '#E0F2FE', textColor: '#0369A1' },
  office: { iconName: 'Building2', bgColor: '#F1F5F9', textColor: '#475569' },
  stationery: { iconName: 'FileText', bgColor: '#F1F5F9', textColor: '#475569' },
  raw_material: { iconName: 'Layers', bgColor: '#FFEDD5', textColor: '#C2410C' },
  water: { iconName: 'Droplets', bgColor: '#E0F2FE', textColor: '#0284C7' },
};

const DEFAULT_CATEGORY_VISUAL: { iconName: CategoryIconName; bgColor: string; textColor: string } = {
  iconName: 'Receipt',
  bgColor: '#F1F5F9',
  textColor: '#475569',
};

export function getCategoryVisual(categoryName?: string | null): CategoryVisual {
  if (!categoryName) {
    return {
      ...DEFAULT_CATEGORY_VISUAL,
      icon: '',
    };
  }
  const clean = categoryName.trim().toLowerCase();
  for (const [key, visual] of Object.entries(CATEGORY_VISUALS)) {
    if (clean.includes(key)) {
      return {
        ...visual,
        icon: '',
      };
    }
  }
  return {
    ...DEFAULT_CATEGORY_VISUAL,
    icon: '',
  };
}

export type PaymentMethodIconName = 'Banknote' | 'QrCode' | 'Landmark' | 'FileCheck2';

export interface PaymentMethodOption {
  id: PaymentMethod;
  label: string;
  iconName: PaymentMethodIconName;
  icon: string; // Deprecated fallback
}

export const PAYMENT_METHOD_OPTIONS: PaymentMethodOption[] = [
  { id: 'CASH', label: 'Cash', iconName: 'Banknote', icon: '' },
  { id: 'UPI', label: 'UPI / QR', iconName: 'QrCode', icon: '' },
  { id: 'BANK_TRANSFER', label: 'Bank Transfer', iconName: 'Landmark', icon: '' },
  { id: 'CHEQUE', label: 'Cheque', iconName: 'FileCheck2', icon: '' },
];

export function getPaymentMethodInfo(method?: PaymentMethod | string | null): PaymentMethodOption {
  const found = PAYMENT_METHOD_OPTIONS.find((p) => p.id === method);
  if (found) return found;
  return {
    id: (method as PaymentMethod) || 'CASH',
    label: method ? method.replaceAll('_', ' ') : '—',
    iconName: 'Banknote',
    icon: '',
  };
}
