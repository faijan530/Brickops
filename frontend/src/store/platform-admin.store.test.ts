import { beforeEach, describe, expect, it } from "vitest";
import { useAuthStore } from "./auth.store";
import { usePlatformAdminStore } from "./platform-admin.store";

describe("platform admin auth isolation", () => {
  beforeEach(() => {
    localStorage.clear();
    useAuthStore.getState().clearAuth();
    usePlatformAdminStore.getState().clearAuth();
  });

  it("does not share platform credentials with the tenant auth store", () => {
    usePlatformAdminStore.getState().setAuth({
      accessToken: "platform-access",
      refreshToken: "platform-refresh",
      sessionId: "platform-session",
      admin: { id: "admin", fullName: "Platform Admin", email: "admin@example.com", role: "SUPER_ADMIN", permissions: [] }
    });

    expect(useAuthStore.getState().accessToken).toBeNull();
    expect(usePlatformAdminStore.getState().accessToken).toBe("platform-access");

    const tenantCache = localStorage.getItem("brickops-auth-cache");
    const platformCache = localStorage.getItem("brickops-platform-admin-auth-cache");
    expect(tenantCache).not.toBeNull();
    expect(platformCache).not.toBeNull();

    const tenantState = JSON.parse(tenantCache!).state as { accessToken: string | null; refreshToken: string | null; sessionId: string | null };
    const platformState = JSON.parse(platformCache!).state as { accessToken: string | null; refreshToken: string | null; sessionId: string | null };

    expect(tenantState.accessToken).toBeNull();
    expect(tenantState.refreshToken).toBeNull();
    expect(tenantState.sessionId).toBeNull();
    expect(platformState.accessToken).toBe("platform-access");
    expect(platformState.refreshToken).toBe("platform-refresh");
    expect(platformState.sessionId).toBe("platform-session");
  });
});
