import type { PublicLeadInput } from "../validator/public-lead.validator";
import { PublicLeadRepository } from "../repository/public-lead.repository";

const SAFE_SOURCE_PATH = /^\/(?:$|features(?:\/[a-z0-9-]+)?|pricing|about|why-brickops|contact|book-demo|privacy|terms|how-it-works|solutions(?:\/[a-z0-9-]+)?|resources(?:\/[a-z0-9-]+)?|blog(?:\/[a-z0-9-]+)?)$/;

function normalizeSourcePage(value?: string) {
  if (!value) return "/book-demo";
  const path = value.trim().split(/[?#]/, 1)[0] || "/book-demo";
  return SAFE_SOURCE_PATH.test(path) ? path : "/book-demo";
}

function normalizeReferrer(value?: string) {
  if (!value) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    return `${url.origin}${url.pathname}`.slice(0, 500);
  } catch {
    return null;
  }
}

export class PublicLeadService {
  private readonly repository = new PublicLeadRepository();

  async create(input: PublicLeadInput, metadata: { sourcePageHeader?: string; referrerHeader?: string }) {
    const lead = await this.repository.create({
      ...input,
      sourcePage: normalizeSourcePage(metadata.sourcePageHeader),
      referrer: normalizeReferrer(metadata.referrerHeader)
    });

    return {
      enquiryId: lead.id,
      status: lead.status,
      submittedAt: lead.createdAt
    };
  }
}

export const publicLeadSanitizers = { normalizeSourcePage, normalizeReferrer };
