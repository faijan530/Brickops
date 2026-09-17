const ONES = [
  "",
  "One",
  "Two",
  "Three",
  "Four",
  "Five",
  "Six",
  "Seven",
  "Eight",
  "Nine",
  "Ten",
  "Eleven",
  "Twelve",
  "Thirteen",
  "Fourteen",
  "Fifteen",
  "Sixteen",
  "Seventeen",
  "Eighteen",
  "Nineteen"
] as const;

const TENS = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"] as const;

function integerToIndianWords(value: bigint): string {
  if (value === 0n) return "Zero";
  if (value < 20n) return ONES[Number(value)] ?? "";
  if (value < 100n) {
    const tens = TENS[Number(value / 10n)] ?? "";
    const remainder = value % 10n;
    return remainder === 0n ? tens : `${tens} ${integerToIndianWords(remainder)}`;
  }
  if (value < 1_000n) {
    const remainder = value % 100n;
    const prefix = `${integerToIndianWords(value / 100n)} Hundred`;
    return remainder === 0n ? prefix : `${prefix} ${integerToIndianWords(remainder)}`;
  }
  if (value < 100_000n) {
    const remainder = value % 1_000n;
    const prefix = `${integerToIndianWords(value / 1_000n)} Thousand`;
    return remainder === 0n ? prefix : `${prefix} ${integerToIndianWords(remainder)}`;
  }
  if (value < 10_000_000n) {
    const remainder = value % 100_000n;
    const prefix = `${integerToIndianWords(value / 100_000n)} Lakh`;
    return remainder === 0n ? prefix : `${prefix} ${integerToIndianWords(remainder)}`;
  }

  const remainder = value % 10_000_000n;
  const prefix = `${integerToIndianWords(value / 10_000_000n)} Crore`;
  return remainder === 0n ? prefix : `${prefix} ${integerToIndianWords(remainder)}`;
}

/**
 * Formats a persisted INR monetary amount into words without performing any
 * accounting calculation. The input is intentionally a decimal string so the
 * formatter never introduces JavaScript floating-point rounding.
 */
export function amountToIndianCurrencyWords(value: string): string {
  const normalized = value.trim();
  if (!/^-?\d+(?:\.\d+)?$/.test(normalized)) {
    throw new Error(`Invalid monetary amount: ${value}`);
  }

  const negative = normalized.startsWith("-");
  const unsigned = negative ? normalized.slice(1) : normalized;
  const [rupeePartRaw, paisePartRaw = ""] = unsigned.split(".");
  const rupees = BigInt(rupeePartRaw || "0");

  // Invoice money columns are persisted at scale 2. Padding here is display
  // normalization only; no authoritative invoice amount is recalculated.
  const paiseDigits = paisePartRaw.padEnd(2, "0").slice(0, 2);
  const paise = BigInt(paiseDigits || "0");

  const rupeeWords = `${integerToIndianWords(rupees)} Rupee${rupees === 1n ? "" : "s"}`;
  const paiseWords = paise > 0n ? ` and ${integerToIndianWords(paise)} Paise` : "";
  const prefix = negative ? "Minus " : "";

  return `${prefix}${rupeeWords}${paiseWords} Only`;
}
