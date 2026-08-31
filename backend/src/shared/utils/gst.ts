const GSTIN_ALPHABET = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";

export type GstDocumentTaxability = "TAXABLE" | "EXEMPT" | "NIL_RATED" | "NON_GST";
export type GstDocumentType = "TAX_INVOICE" | "BILL_OF_SUPPLY" | "NON_GST_INVOICE";

export const GST_STATE_CODES: Record<string, string> = {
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
  karnataka: "29",
  goa: "30",
  lakshadweep: "31",
  kerala: "32",
  "tamil nadu": "33",
  puducherry: "34",
  "andaman and nicobar islands": "35",
  telangana: "36",
  "andhra pradesh": "37",
  ladakh: "38"
};

export function normalizeGstin(value?: string | null): string | null {
  const normalized = value?.trim().toUpperCase() ?? "";
  return normalized || null;
}

export function stateCodeFromName(value?: string | null): string | null {
  if (!value) return null;
  const normalized = value.trim().toLowerCase().replace(/\s+/g, " ");
  if (/^\d{2}$/.test(normalized)) return normalized;
  return GST_STATE_CODES[normalized] ?? null;
}

export function gstinStateCode(value?: string | null): string | null {
  const gstin = normalizeGstin(value);
  return gstin && /^\d{2}/.test(gstin) ? gstin.slice(0, 2) : null;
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

export function isValidGstin(value?: string | null): boolean {
  const gstin = normalizeGstin(value);
  if (!gstin || !/^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(gstin)) return false;
  const expected = calculateGstinCheckCharacter(gstin.slice(0, 14));
  return Boolean(expected && expected === gstin[14]);
}

export function isGstinStateConsistent(gstin?: string | null, state?: string | null): boolean {
  if (!gstin || !state) return true;
  const stateCode = stateCodeFromName(state);
  return !stateCode || gstinStateCode(gstin) === stateCode;
}

export function classifyGstDocumentType(
  invoiceType: "GST" | "NON_GST",
  taxabilities: GstDocumentTaxability[]
): GstDocumentType {
  if (invoiceType === "NON_GST") return "NON_GST_INVOICE";
  if (taxabilities.some((value) => value === "NON_GST")) {
    throw new Error("GST_NON_GST_ITEM_REQUIRES_NON_GST_INVOICE");
  }
  return taxabilities.some((value) => value === "TAXABLE") ? "TAX_INVOICE" : "BILL_OF_SUPPLY";
}
