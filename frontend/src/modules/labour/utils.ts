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
      text: "₹0",
      amountStr: "₹0",
      type: "SETTLED",
      colorClass: "text-slate-600 font-semibold"
    };
  }
  const num = typeof amount === "string" ? parseFloat(amount) : amount;
  if (isNaN(num) || num === 0) {
    return {
      text: "₹0",
      amountStr: "₹0",
      type: "SETTLED",
      colorClass: "text-slate-600 font-semibold"
    };
  }
  if (num < 0) {
    const absVal = Math.abs(num);
    return {
      text: `Adv ${formatCurrency(absVal)}`,
      amountStr: formatCurrency(absVal),
      type: "ADVANCE",
      colorClass: "text-emerald-700 font-bold"
    };
  }
  return {
    text: formatCurrency(num),
    amountStr: formatCurrency(num),
    type: "OUTSTANDING",
    colorClass: "text-rose-700 font-bold"
  };
}

export type DatePreset = "ALL" | "TODAY" | "THIS_WEEK" | "THIS_MONTH" | "CUSTOM";

export function isDateInPresetRange(
  dateStr: string | Date | undefined | null,
  preset: DatePreset,
  customStartDate?: string,
  customEndDate?: string
): boolean {
  if (!dateStr || preset === "ALL") return true;
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return true;

  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);

  if (preset === "TODAY") {
    return d >= startOfToday && d <= endOfToday;
  }

  if (preset === "THIS_WEEK") {
    const startOfWeek = new Date(startOfToday);
    const day = startOfWeek.getDay();
    const diff = startOfWeek.getDate() - day + (day === 0 ? -6 : 1);
    startOfWeek.setDate(diff);
    return d >= startOfWeek && d <= endOfToday;
  }

  if (preset === "THIS_MONTH") {
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    return d >= startOfMonth && d <= endOfToday;
  }

  if (preset === "CUSTOM") {
    if (customStartDate) {
      const start = new Date(customStartDate);
      start.setHours(0, 0, 0, 0);
      if (d < start) return false;
    }
    if (customEndDate) {
      const end = new Date(customEndDate);
      end.setHours(23, 59, 59, 999);
      if (d > end) return false;
    }
    return true;
  }

  return true;
}
