import type { PaymentMethod } from './api';

export function isValidAmount(value: number): boolean {
  return Number.isFinite(value) && value > 0;
}

export interface CategoryVisual {
  icon: string;
  bgColor: string;
  textColor: string;
}

const CATEGORY_VISUALS: Record<string, CategoryVisual> = {
  diesel: { icon: '⛽', bgColor: '#FEF3C7', textColor: '#B45309' },
  fuel: { icon: '⛽', bgColor: '#FEF3C7', textColor: '#B45309' },
  petrol: { icon: '⛽', bgColor: '#FEF3C7', textColor: '#B45309' },
  electricity: { icon: '⚡', bgColor: '#EFF6FF', textColor: '#2563EB' },
  power: { icon: '⚡', bgColor: '#EFF6FF', textColor: '#2563EB' },
  repairs: { icon: '🔧', bgColor: '#FEE2E2', textColor: '#DC2626' },
  maintenance: { icon: '🛠️', bgColor: '#FEE2E2', textColor: '#DC2626' },
  food: { icon: '🍲', bgColor: '#ECFDF5', textColor: '#047857' },
  tea: { icon: '☕', bgColor: '#ECFDF5', textColor: '#047857' },
  snacks: { icon: '🍪', bgColor: '#ECFDF5', textColor: '#047857' },
  transport: { icon: '🚚', bgColor: '#F3E8FF', textColor: '#7E22CE' },
  freight: { icon: '🚛', bgColor: '#F3E8FF', textColor: '#7E22CE' },
  loading: { icon: '📦', bgColor: '#F3E8FF', textColor: '#7E22CE' },
  labour: { icon: '👷', bgColor: '#E0F2FE', textColor: '#0369A1' },
  wages: { icon: '👷', bgColor: '#E0F2FE', textColor: '#0369A1' },
  office: { icon: '📋', bgColor: '#F1F5F9', textColor: '#475569' },
  stationery: { icon: '📝', bgColor: '#F1F5F9', textColor: '#475569' },
  raw_material: { icon: '🧱', bgColor: '#FFEDD5', textColor: '#C2410C' },
  water: { icon: '💧', bgColor: '#E0F2FE', textColor: '#0284C7' },
};

const DEFAULT_CATEGORY_VISUAL: CategoryVisual = {
  icon: '🧾',
  bgColor: '#F1F5F9',
  textColor: '#475569',
};

export function getCategoryVisual(categoryName?: string | null): CategoryVisual {
  if (!categoryName) return DEFAULT_CATEGORY_VISUAL;
  const clean = categoryName.trim().toLowerCase();
  for (const [key, visual] of Object.entries(CATEGORY_VISUALS)) {
    if (clean.includes(key)) {
      return visual;
    }
  }
  return DEFAULT_CATEGORY_VISUAL;
}

export const PAYMENT_METHOD_OPTIONS: { id: PaymentMethod; label: string; icon: string }[] = [
  { id: 'CASH', label: 'Cash', icon: '💵' },
  { id: 'UPI', label: 'UPI / QR', icon: '📱' },
  { id: 'BANK_TRANSFER', label: 'Bank Transfer', icon: '🏦' },
  { id: 'CHEQUE', label: 'Cheque', icon: '📝' },
];

export function getPaymentMethodInfo(method?: PaymentMethod | string | null): { label: string; icon: string } {
  const found = PAYMENT_METHOD_OPTIONS.find((p) => p.id === method);
  if (found) return found;
  return { label: method ? method.replaceAll('_', ' ') : '—', icon: '💳' };
}
