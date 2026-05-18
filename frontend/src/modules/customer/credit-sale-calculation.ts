export type CreditSaleMode = "FULLY_PAID" | "PARTIAL" | "DUE";

export function computeCreditSalePreview(input: {
  totalAmount: number;
  receivedAmount: number;
  currentOutstanding: number;
}): {
  mode: CreditSaleMode;
  pendingAmount: number;
  projectedOutstanding: number;
} {
  const totalAmount = Number.isFinite(input.totalAmount) ? Math.max(0, input.totalAmount) : 0;
  const receivedAmount = Number.isFinite(input.receivedAmount) ? Math.max(0, input.receivedAmount) : 0;
  const pendingAmount = Math.max(0, totalAmount - receivedAmount);
  const currentOutstanding = Number.isFinite(input.currentOutstanding) ? input.currentOutstanding : 0;
  const projectedOutstanding = currentOutstanding + pendingAmount;

  const mode: CreditSaleMode = pendingAmount <= 0 ? "FULLY_PAID" : receivedAmount > 0 ? "PARTIAL" : "DUE";
  return { mode, pendingAmount, projectedOutstanding };
}
