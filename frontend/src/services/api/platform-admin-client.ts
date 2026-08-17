import axios from "axios";
import { usePlatformAdminStore } from "@/store/platform-admin.store";
import type { ApiResponse } from "@/types/api";
import { AppClientError, errorMapper } from "@/utils/error";

const baseURL = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4000/api/v1";
export const platformAdminClient = axios.create({ baseURL, timeout: 180_000 });

let refreshing = false;
let queue: Array<{ resolve: (token: string) => void; reject: (error: AppClientError) => void }> = [];
const authEndpoint = (url?: string) => Boolean(url && (url.includes("/platform-admin/auth/login") || url.includes("/platform-admin/auth/mfa/verify") || url.includes("/platform-admin/auth/refresh")));

platformAdminClient.interceptors.request.use((request) => {
  const token = usePlatformAdminStore.getState().accessToken;
  if (token) request.headers.Authorization = `Bearer ${token}`;
  return request;
});

platformAdminClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const mapped = errorMapper(error);
    const original = error.config as { _platformRetry?: boolean; headers?: Record<string, string>; url?: string } | undefined;
    if (error.response?.status !== 401 || !original || original._platformRetry || authEndpoint(original.url)) return Promise.reject(mapped);

    const refreshToken = usePlatformAdminStore.getState().refreshToken;
    if (!refreshToken) {
      usePlatformAdminStore.getState().clearAuth();
      if (typeof window !== "undefined") window.location.href = "/platform-admin/login";
      return Promise.reject(mapped);
    }

    if (refreshing) {
      return new Promise((resolve, reject) => {
        queue.push({
          resolve: (token) => {
            original.headers = original.headers ?? {};
            original.headers.Authorization = `Bearer ${token}`;
            resolve(platformAdminClient(original));
          },
          reject
        });
      });
    }

    refreshing = true;
    original._platformRetry = true;
    try {
      const response = await platformAdminClient.post<ApiResponse<{ accessToken: string }>>("/platform-admin/auth/refresh", { refreshToken });
      const token = response.data.data.accessToken;
      usePlatformAdminStore.getState().setAccessToken(token);
      queue.forEach((item) => item.resolve(token));
      queue = [];
      original.headers = original.headers ?? {};
      original.headers.Authorization = `Bearer ${token}`;
      return platformAdminClient(original);
    } catch {
      const expired: AppClientError = { code: "PLATFORM_SESSION_EXPIRED", userMessage: "Platform admin session expired. Please login again.", message: "Platform session expired" };
      queue.forEach((item) => item.reject(expired));
      queue = [];
      usePlatformAdminStore.getState().clearAuth();
      if (typeof window !== "undefined") window.location.href = "/platform-admin/login";
      return Promise.reject(expired);
    } finally {
      refreshing = false;
    }
  }
);
