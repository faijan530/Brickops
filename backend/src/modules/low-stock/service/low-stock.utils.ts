export type LowStockSeverity = "LOW" | "CRITICAL" | "OUT_OF_STOCK";

export const getLowStockSeverity = (quantity: number, threshold: number): LowStockSeverity => {
  if (quantity <= 0) return "OUT_OF_STOCK";
  if (threshold > 0 && quantity <= threshold * 0.25) return "CRITICAL";
  return "LOW";
};

export const getShortageQty = (quantity: number, threshold: number): number => {
  return Math.max(threshold - quantity, 0);
};

