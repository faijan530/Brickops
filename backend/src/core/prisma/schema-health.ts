import { prisma } from "./client";

type ColumnRow = { column_name: string };

const requiredColumns: Array<{ table: string; columns: string[] }> = [
  { table: "Vendor", columns: ["district", "state", "notes", "deletedAt", "status"] },
  { table: "VendorPayment", columns: ["paymentDate", "paidByUserId"] },
  { table: "VendorAccountSummary", columns: ["currentOutstanding", "totalPaid", "totalPurchase"] },
  { table: "VendorLedger", columns: ["createdBy", "referenceType", "entryType", "balanceAfter"] }
];

export const verifyVendorSchemaHealth = async (): Promise<void> => {
  for (const item of requiredColumns) {
    const rows = await prisma.$queryRaw<ColumnRow[]>`
      SELECT column_name
      FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = ${item.table}
    `;
    const existing = new Set(rows.map((r) => r.column_name));
    const missing = item.columns.filter((c) => !existing.has(c));
    if (missing.length) {
      throw new Error(`Schema drift detected for ${item.table}. Missing columns: ${missing.join(", ")}`);
    }
  }
};

