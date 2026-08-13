export function formatCurrency(amount: string | number) {
  const num = typeof amount === "string" ? parseFloat(amount) : amount;
  if (isNaN(num)) return "₹0";
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0
  }).format(num);
}

export function formatLabourBalance(amount: string | number | null | undefined) {
  if (amount === null || amount === undefined) {
    return {
      text: "Settled",
      amountStr: "₹0",
      type: "SETTLED",
      colorClass: "text-slate-600 font-semibold"
    };
  }
  const num = typeof amount === "string" ? parseFloat(amount) : amount;
  if (isNaN(num) || num === 0) {
    return {
      text: "Settled",
      amountStr: "₹0",
      type: "SETTLED",
      colorClass: "text-slate-600 font-semibold"
    };
  }
  if (num < 0) {
    const absVal = Math.abs(num);
    return {
      text: `Advance ${formatCurrency(absVal)}`,
      amountStr: formatCurrency(absVal),
      type: "ADVANCE",
      colorClass: "text-emerald-700 font-bold"
    };
  }
  return {
    text: `Outstanding ${formatCurrency(num)}`,
    amountStr: formatCurrency(num),
    type: "OUTSTANDING",
    colorClass: "text-rose-700 font-bold"
  };
}
