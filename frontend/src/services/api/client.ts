import axios from "axios";
import { useAuthStore } from "@/store/auth.store";
import { ApiResponse } from "@/types/api";
import { errorMapper } from "@/utils/error";

const baseURL = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4000/api/v1";

export const apiClient = axios.create({ baseURL, timeout: 10000 });

let isRefreshing = false;
let queue: Array<(token: string) => void> = [];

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

    if (error.response?.status !== 401 || !originalRequest || originalRequest._retry) {
      return Promise.reject(mappedError);
    }

    const { refreshToken } = useAuthStore.getState();
    if (!refreshToken) {
      useAuthStore.getState().clearAuth();
      if (typeof window !== "undefined") window.location.href = "/login";
      return Promise.reject(mappedError);
    }

    if (isRefreshing) {
      return new Promise((resolve) => {
        queue.push((token: string) => {
          originalRequest.headers = originalRequest.headers ?? {};
          originalRequest.headers.Authorization = `Bearer ${token}`;
          resolve(apiClient(originalRequest));
        });
      });
    }

    originalRequest._retry = true;
    isRefreshing = true;

    try {
      const response = await apiClient.post<ApiResponse<{ accessToken: string }>>("/auth/refresh", { refreshToken });
      const newAccessToken = response.data.data.accessToken;
      useAuthStore.getState().setAccessToken(newAccessToken);
      queue.forEach((cb) => cb(newAccessToken));
      queue = [];
      originalRequest.headers = originalRequest.headers ?? {};
      originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
      return apiClient(originalRequest);
    } catch {
      useAuthStore.getState().clearAuth();
      if (typeof window !== "undefined") window.location.href = "/login";
      return Promise.reject({
        code: "AUTH_SESSION_EXPIRED",
        userMessage: "Session expired. Please login again.",
        message: "Session expired"
      });
    } finally {
      isRefreshing = false;
    }
  }
);
