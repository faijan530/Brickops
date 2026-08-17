import { prisma } from "../../../core/prisma/client";
import type { PublicLeadInput } from "../validator/public-lead.validator";

export class PublicLeadRepository {
  create(input: PublicLeadInput & { sourcePage: string; referrer?: string | null }) {
    return prisma.publicLead.create({
      data: {
        name: input.name,
        mobile: input.mobile,
        businessName: input.businessName || null,
        cityDistrict: input.cityDistrict || null,
        state: input.state || null,
        numberOfPlants: input.numberOfPlants ?? null,
        message: input.message || null,
        sourcePage: input.sourcePage,
        utmSource: input.utmSource || null,
        utmMedium: input.utmMedium || null,
        utmCampaign: input.utmCampaign || null,
        referrer: input.referrer ?? null,
        consent: input.consent ?? false
      },
      select: { id: true, status: true, createdAt: true }
    });
  }
}
