import { AxiosError } from "axios";
import { ApiErrorPayload } from "@/types/api";
import { ERROR_CODES, ErrorCode } from "./errorCodes";

export interface AppClientError {
  code: ErrorCode;
  message: string;
  userMessage: string;
  statusCode?: number;
  field?: string;
  isOffline?: boolean;
}

type BackendErrorResponse = {
  message?: string;
  errorCode?: string;
  error?: Partial<ApiErrorPayload>;
};

const DEFAULT_MESSAGE = "Something went wrong. Please try again.";

export const errorMapper = (error: unknown): AppClientError => {
  if (typeof error === "object" && error !== null && "userMessage" in error) {
    const typed = error as Partial<AppClientError>;
    return {
      code: typed.code ?? ERROR_CODES.internalError,
      message: typed.message ?? typed.userMessage ?? DEFAULT_MESSAGE,
      userMessage: typed.userMessage ?? DEFAULT_MESSAGE,
      statusCode: typed.statusCode,
      field: typed.field,
      isOffline: typed.isOffline
    };
  }

  if (typeof navigator !== "undefined" && !navigator.onLine) {
    return {
      code: ERROR_CODES.networkOffline,
      message: "Offline",
      userMessage: "No internet connection. Please check your network and try again.",
      isOffline: true
    };
  }

  if (error instanceof AxiosError) {
    const backendPayload = (error.response?.data ?? {}) as BackendErrorResponse;
    const errorData = backendPayload.error;
    const code = errorData?.code ?? backendPayload.errorCode ?? ERROR_CODES.internalError;
    const statusCode = errorData?.statusCode ?? error.response?.status;

    if (error.code === "ECONNABORTED") {
      return {
        code: ERROR_CODES.timeout,
        message: "Request timeout",
        userMessage: "The request took too long. Please try again."
      };
    }

    if (!error.response) {
      return {
        code: ERROR_CODES.networkOffline,
        message: error.message,
        userMessage: "Unable to reach the server. Please try again.",
        isOffline: true
      };
    }

    if (statusCode === 401) {
      return {
        code,
        statusCode,
        message: errorData?.message ?? backendPayload.message ?? "Unauthorized",
        userMessage: "Session expired. Please login again.",
        field: errorData?.field
      };
    }

    if (statusCode === 403) {
      return {
        code,
        statusCode,
        message: errorData?.message ?? backendPayload.message ?? "Forbidden",
        userMessage: "You do not have permission to perform this action.",
        field: errorData?.field
      };
    }

    return {
      code,
      statusCode,
      message: errorData?.message ?? backendPayload.message ?? DEFAULT_MESSAGE,
      userMessage: errorData?.userMessage ?? backendPayload.message ?? DEFAULT_MESSAGE,
      field: errorData?.field
    };
  }

  if (error instanceof Error) {
    return { code: ERROR_CODES.internalError, message: error.message, userMessage: DEFAULT_MESSAGE };
  }

  return { code: ERROR_CODES.internalError, message: DEFAULT_MESSAGE, userMessage: DEFAULT_MESSAGE };
};
