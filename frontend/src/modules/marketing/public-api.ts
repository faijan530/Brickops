import axios from "axios";
import { resolveApiBaseUrl } from "@/services/api/base-url";
import type { ApiResponse } from "@/types/api";

const baseURL = resolveApiBaseUrl();

export const publicClient = axios.create({
  baseURL,
  timeout: 20_000,
  withCredentials: false
});

export type PublicLeadPayload = {
  name: string;
  mobile: string;
  businessName?: string;
  cityDistrict?: string;
  state?: string;
  numberOfPlants?: number;
  message?: string;
  intent?: string;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  consent?: boolean;
};

export type PublicLeadResult = {
  enquiryId: string;
  status: string;
  submittedAt: string;
};

export type PublicPlanPrice = {
  priceVersionId: string;
  version: number;
  billingCycle: "MONTHLY" | "YEARLY" | "CUSTOM";
  amount: number;
  currency: string;
  taxBehavior: string;
};

export type PublicPlan = {
  id: string;
  code: string;
  name: string;
  trialDays: number;
  maxPlants: number | null;
  maxUsers: number | null;
  features: string[];
  sortOrder: number;
  isRecommended: boolean;
  ctaMode: "START_FREE" | "START_TRIAL" | "CHOOSE_PLAN" | "TALK_TO_SALES";
  annualSavingPercent: number;
  prices: PublicPlanPrice[];
};

export async function submitPublicLead(payload: PublicLeadPayload, sourcePage: string) {
  const response = await publicClient.post<ApiResponse<PublicLeadResult>>("/public/leads", payload, {
    headers: { "x-brickops-source-page": sourcePage }
  });
  return response.data.data;
}

export async function fetchPublicPlans() {
  const response = await publicClient.get<ApiResponse<PublicPlan[]>>("/subscription/plans/public");
  return response.data.data;
}

export function readMarketingAttribution(search: string) {
  const params = new URLSearchParams(search);
  const clean = (key: string, max: number) => {
    const value = params.get(key)?.trim();
    return value ? value.slice(0, max) : undefined;
  };
  return {
    intent: clean("intent", 80),
    utmSource: clean("utm_source", 120),
    utmMedium: clean("utm_medium", 120),
    utmCampaign: clean("utm_campaign", 160)
  };
}
