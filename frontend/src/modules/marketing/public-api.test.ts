import { beforeEach, describe, expect, it } from "vitest";
import { useAuthStore } from "@/store/auth.store";
import { publicClient, readMarketingAttribution } from "./public-api";

describe("P2A-03 public marketing API", () => {
  beforeEach(() => {
    localStorage.clear();
    useAuthStore.getState().clearAuth();
    delete publicClient.defaults.headers.common.Authorization;
  });

  it("does not inherit tenant credentials when a tenant access token exists", () => {
    useAuthStore.getState().setAccessToken("tenant-secret-token");
    expect(useAuthStore.getState().accessToken).toBe("tenant-secret-token");
    expect(publicClient.defaults.withCredentials).toBe(false);
    expect(publicClient.defaults.headers.common.Authorization).toBeUndefined();
  });

  it("reads only supported bounded marketing attribution and intent fields", () => {
    const result = readMarketingAttribution(`?intent=${"e".repeat(100)}&utm_source=%20search%20&utm_medium=cpc&utm_campaign=${"x".repeat(200)}&token=secret`);
    expect(result.intent).toHaveLength(80);
    expect(result.utmSource).toBe("search");
    expect(result.utmMedium).toBe("cpc");
    expect(result.utmCampaign).toHaveLength(160);
    expect(result).not.toHaveProperty("token");
  });
});
