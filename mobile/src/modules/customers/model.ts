const GSTIN_ALPHABET = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';

export const GST_STATE_CODES: Record<string, string> = {
  'jammu and kashmir': '01',
  'himachal pradesh': '02',
  punjab: '03',
  chandigarh: '04',
  uttarakhand: '05',
  haryana: '06',
  delhi: '07',
  rajasthan: '08',
  'uttar pradesh': '09',
  bihar: '10',
  sikkim: '11',
  'arunachal pradesh': '12',
  nagaland: '13',
  manipur: '14',
  mizoram: '15',
  tripura: '16',
  meghalaya: '17',
  assam: '18',
  'west bengal': '19',
  jharkhand: '20',
  odisha: '21',
  chhattisgarh: '22',
  'madhya pradesh': '23',
  gujarat: '24',
  'dadra and nagar haveli and daman and diu': '26',
  maharashtra: '27',
  karnataka: '29',
  goa: '30',
  lakshadweep: '31',
  kerala: '32',
  'tamil nadu': '33',
  puducherry: '34',
  'andaman and nicobar islands': '35',
  telangana: '36',
  'andhra pradesh': '37',
  ladakh: '38',
};

export function isValidIndianMobile(value: string): boolean {
  return value === '' || /^[6-9]\d{9}$/.test(value);
}

export function calculateGstinCheckCharacter(first14: string): string | null {
  const value = first14.trim().toUpperCase();
  if (value.length !== 14) return null;
  let factor = 2;
  let sum = 0;
  for (let index = value.length - 1; index >= 0; index -= 1) {
    const codePoint = GSTIN_ALPHABET.indexOf(value[index]!);
    if (codePoint < 0) return null;
    const product = factor * codePoint;
    factor = factor === 2 ? 1 : 2;
    sum += Math.floor(product / 36) + (product % 36);
  }
  return GSTIN_ALPHABET[(36 - (sum % 36)) % 36] ?? null;
}

export function isValidGstin(value: string): boolean {
  if (value === '') return true;
  const gstin = value.trim().toUpperCase();
  if (!/^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(gstin)) return false;
  return calculateGstinCheckCharacter(gstin.slice(0, 14)) === gstin[14];
}

export function stateCodeFromName(value: string): string | null {
  const normalized = value.trim().toLowerCase().replace(/\s+/g, ' ');
  if (/^\d{2}$/.test(normalized)) return normalized;
  return GST_STATE_CODES[normalized] ?? null;
}

export function isGstinStateConsistent(gstin: string, state: string): boolean {
  if (!gstin || !state) return true;
  const stateCode = stateCodeFromName(state);
  return !stateCode || gstin.slice(0, 2) === stateCode;
}

export function isValidCustomerPayment(amount: number): boolean {
  return Number.isFinite(amount) && amount > 0;
}

export function balanceSemantic(
  outstanding: number,
  advance: number,
): 'OUTSTANDING' | 'ADVANCE' | 'SETTLED' | 'MIXED' {
  if (outstanding > 0 && advance > 0) return 'MIXED';
  if (outstanding > 0) return 'OUTSTANDING';
  if (advance > 0) return 'ADVANCE';
  return 'SETTLED';
}
