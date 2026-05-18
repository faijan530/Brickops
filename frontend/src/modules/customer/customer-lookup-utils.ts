export type LookupRow = {
  id: string;
  name: string;
  mobile?: string | null;
  gstin?: string | null;
  district?: string | null;
  status?: "ACTIVE" | "INACTIVE";
  outstanding?: string | null;
  lastPaymentDate?: string | null;
};

export const normalizeLookupText = (value: string) => value.trim().toLowerCase();

export const filterLookupRows = (rows: LookupRow[], query: string) => {
  const q = normalizeLookupText(query);
  if (!q) return rows;
  return rows.filter((c) =>
    [c.name, c.mobile ?? "", c.gstin ?? "", c.district ?? ""].some((v) => normalizeLookupText(v).includes(q))
  );
};

export const orderRecentCustomerIds = (existing: string[], customerId: string, max = 20) =>
  [customerId, ...existing.filter((id) => id !== customerId)].slice(0, max);
