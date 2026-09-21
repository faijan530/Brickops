import axios from "axios";
import { useAuthStore } from "@/store/auth.store";
import { ApiResponse } from "@/types/api";
import { AppClientError, errorMapper } from "@/utils/error";
import { resolveApiBaseUrl } from "./base-url";

const baseURL = resolveApiBaseUrl();
const requestTimeoutMs = 180_000;

export const apiClient = axios.create({ baseURL, timeout: requestTimeoutMs });

let isRefreshing = false;
let queue: Array<{ resolve: (token: string) => void; reject: (error: AppClientError) => void }> = [];

const isAuthEndpoint = (url?: string) =>
  Boolean(url && (url.includes("/auth/login") || url.includes("/auth/refresh") || url.includes("/auth/register")));

apiClient.interceptors.request.use((config) => {
  const token = useAuthStore.getState().accessToken;
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const mappedError = errorMapper(error);
    const originalRequest = error.config as { _retry?: boolean; headers?: Record<string, string> } | undefined;

    if (mappedError.isOffline && typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("brickops:offline", { detail: mappedError.userMessage }));
    }

    if (error.response?.status === 409 && mappedError.code === "ACTIVE_PLANT_RESELECTION_REQUIRED") {
      useAuthStore.getState().setSessionPlantContext(null, true);
      if (
        typeof window !== "undefined"
        && window.location.pathname !== "/dashboard/select-plant"
      ) {
        window.location.href = "/dashboard/select-plant";
      }
      return Promise.reject(mappedError);
    }

    if (error.response?.status !== 401 || !originalRequest || originalRequest._retry || isAuthEndpoint(error.config?.url)) {
      return Promise.reject(mappedError);
    }

    const { refreshToken } = useAuthStore.getState();
    if (!refreshToken) {
      useAuthStore.getState().clearAuth();
      if (typeof window !== "undefined") window.location.href = "/login";
      return Promise.reject(mappedError);
    }

    if (isRefreshing) {
      return new Promise((resolve, reject) => {
        queue.push({
          resolve: (token: string) => {
            originalRequest.headers = originalRequest.headers ?? {};
            originalRequest.headers.Authorization = `Bearer ${token}`;
            resolve(apiClient(originalRequest));
          },
          reject
        });
      });
    }

    originalRequest._retry = true;
    isRefreshing = true;

    try {
      const response = await apiClient.post<ApiResponse<{
        accessToken: string;
        activePlantId: string | null;
        plantReselectionRequired: boolean;
      }>>("/auth/refresh", { refreshToken });
      const refreshed = response.data.data;
      const newAccessToken = refreshed.accessToken;
      useAuthStore.getState().setAccessToken(newAccessToken);
      useAuthStore.getState().setSessionPlantContext(
        refreshed.activePlantId ?? null,
        refreshed.plantReselectionRequired ?? false
      );
      queue.forEach(({ resolve }) => resolve(newAccessToken));
      queue = [];
      originalRequest.headers = originalRequest.headers ?? {};
      originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
      return apiClient(originalRequest);
    } catch {
      const refreshError: AppClientError = {
        code: "AUTH_SESSION_EXPIRED",
        userMessage: "Session expired. Please login again.",
        message: "Session expired"
      };
      queue.forEach(({ reject }) => reject(refreshError));
      queue = [];
      useAuthStore.getState().clearAuth();
      if (typeof window !== "undefined") window.location.href = "/login";
      return Promise.reject(refreshError);
    } finally {
      isRefreshing = false;
    }
  }
);