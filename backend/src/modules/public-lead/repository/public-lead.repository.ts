import { randomUUID } from "node:crypto";
import { prisma } from "../../../core/prisma/client";
import type { PublicLeadInput } from "../validator/public-lead.validator";

type CreatedLeadRow = {
  id: string;
  status: "NEW" | "CONTACTED" | "QUALIFIED" | "CONVERTED" | "CLOSED";
  createdAt: Date;
};

export class PublicLeadRepository {
  async create(input: PublicLeadInput & { sourcePage: string; referrer?: string | null }) {
    const id = randomUUID();
    const now = new Date();
    const rows = await prisma.$queryRaw<CreatedLeadRow[]>`
      INSERT INTO "marketing"."PublicLead" (
        "id", "name", "mobile", "businessName", "cityDistrict", "state", "numberOfPlants",
        "message", "intent", "status", "sourcePage", "utmSource", "utmMedium", "utmCampaign", "referrer",
        "consent", "createdAt", "updatedAt"
      ) VALUES (
        ${id}::uuid,
        ${input.name},
        ${input.mobile},
        ${input.businessName || null},
        ${input.cityDistrict || null},
        ${input.state || null},
        ${input.numberOfPlants ?? null},
        ${input.message || null},
        ${input.intent || null},
        'NEW',
        ${input.sourcePage},
        ${input.utmSource || null},
        ${input.utmMedium || null},
        ${input.utmCampaign || null},
        ${input.referrer ?? null},
        ${input.consent ?? false},
        ${now},
        ${now}
      )
      RETURNING "id", "status", "createdAt"
    `;
    return rows[0]!;
  }
}
