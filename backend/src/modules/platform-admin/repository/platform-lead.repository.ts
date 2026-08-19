import { Prisma } from "@prisma/client";
import { prisma } from "../../../core/prisma/client";

export type PublicLeadStatus = "NEW" | "CONTACTED" | "QUALIFIED" | "CONVERTED" | "CLOSED";

export type PlatformLeadRow = {
  id: string;
  name: string;
  mobile: string;
  businessName: string | null;
  cityDistrict: string | null;
  state: string | null;
  numberOfPlants: number | null;
  message: string | null;
  status: PublicLeadStatus;
  sourcePage: string;
  utmSource: string | null;
  utmMedium: string | null;
  utmCampaign: string | null;
  referrer: string | null;
  consent: boolean;
  createdAt: Date;
  updatedAt: Date;
};

type Db = Prisma.TransactionClient | typeof prisma;
type CountRow = { count: number };
type SummaryRow = { status: PublicLeadStatus; count: number };

export type PlatformLeadFilters = {
  page: number;
  pageSize: number;
  search?: string;
  status?: PublicLeadStatus;
  sourcePage?: string;
  dateFrom?: Date;
  dateTo?: Date;
};

function whereSql(filters: Omit<PlatformLeadFilters, "page" | "pageSize" | "status"> & { status?: PublicLeadStatus }) {
  const conditions: Prisma.Sql[] = [];
  if (filters.status) conditions.push(Prisma.sql`"status" = ${filters.status}`);
  if (filters.sourcePage) conditions.push(Prisma.sql`"sourcePage" = ${filters.sourcePage}`);
  if (filters.dateFrom) conditions.push(Prisma.sql`"createdAt" >= ${filters.dateFrom}`);
  if (filters.dateTo) conditions.push(Prisma.sql`"createdAt" <= ${filters.dateTo}`);
  if (filters.search) {
    const term = `%${filters.search}%`;
    conditions.push(Prisma.sql`(
      "name" ILIKE ${term}
      OR "mobile" ILIKE ${term}
      OR COALESCE("businessName", '') ILIKE ${term}
      OR COALESCE("cityDistrict", '') ILIKE ${term}
      OR COALESCE("state", '') ILIKE ${term}
    )`);
  }
  return conditions.length ? Prisma.sql`WHERE ${Prisma.join(conditions, " AND ")}` : Prisma.empty;
}

export class PlatformLeadRepository {
  async list(filters: PlatformLeadFilters) {
    const offset = (filters.page - 1) * filters.pageSize;
    const where = whereSql(filters);
    const summaryWhere = whereSql({
      search: filters.search,
      sourcePage: filters.sourcePage,
      dateFrom: filters.dateFrom,
      dateTo: filters.dateTo
    });

    const [rows, countRows, summaryRows] = await Promise.all([
      prisma.$queryRaw<PlatformLeadRow[]>(Prisma.sql`
        SELECT
          "id", "name", "mobile", "businessName", "cityDistrict", "state", "numberOfPlants",
          "message", "status", "sourcePage", "utmSource", "utmMedium", "utmCampaign", "referrer",
          "consent", "createdAt", "updatedAt"
        FROM "marketing"."PublicLead"
        ${where}
        ORDER BY "createdAt" DESC
        LIMIT ${filters.pageSize} OFFSET ${offset}
      `),
      prisma.$queryRaw<CountRow[]>(Prisma.sql`
        SELECT COUNT(*)::int AS "count"
        FROM "marketing"."PublicLead"
        ${where}
      `),
      prisma.$queryRaw<SummaryRow[]>(Prisma.sql`
        SELECT "status", COUNT(*)::int AS "count"
        FROM "marketing"."PublicLead"
        ${summaryWhere}
        GROUP BY "status"
      `)
    ]);

    const summary: Record<PublicLeadStatus, number> = {
      NEW: 0,
      CONTACTED: 0,
      QUALIFIED: 0,
      CONVERTED: 0,
      CLOSED: 0
    };
    for (const row of summaryRows) summary[row.status] = row.count;

    return {
      rows,
      total: countRows[0]?.count ?? 0,
      page: filters.page,
      pageSize: filters.pageSize,
      summary
    };
  }

  async findById(id: string, tx?: Prisma.TransactionClient) {
    const db: Db = tx ?? prisma;
    const rows = await db.$queryRaw<PlatformLeadRow[]>(Prisma.sql`
      SELECT
        "id", "name", "mobile", "businessName", "cityDistrict", "state", "numberOfPlants",
        "message", "status", "sourcePage", "utmSource", "utmMedium", "utmCampaign", "referrer",
        "consent", "createdAt", "updatedAt"
      FROM "marketing"."PublicLead"
      WHERE "id" = ${id}::uuid
      LIMIT 1
    `);
    return rows[0] ?? null;
  }

  async updateStatus(id: string, status: PublicLeadStatus, tx?: Prisma.TransactionClient) {
    const db: Db = tx ?? prisma;
    const rows = await db.$queryRaw<PlatformLeadRow[]>(Prisma.sql`
      UPDATE "marketing"."PublicLead"
      SET "status" = ${status}, "updatedAt" = NOW()
      WHERE "id" = ${id}::uuid
      RETURNING
        "id", "name", "mobile", "businessName", "cityDistrict", "state", "numberOfPlants",
        "message", "status", "sourcePage", "utmSource", "utmMedium", "utmCampaign", "referrer",
        "consent", "createdAt", "updatedAt"
    `);
    return rows[0] ?? null;
  }
}
