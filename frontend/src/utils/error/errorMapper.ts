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
const SUBSCRIPTION_ERROR_CODES = new Set([
  "PLAN_FEATURE_NOT_AVAILABLE",
  "PLAN_PLANT_LIMIT_REACHED",
  "PLAN_USER_LIMIT_REACHED",
  "SUBSCRIPTION_REQUIRED",
  "SUBSCRIPTION_SUSPENDED",
  "SUBSCRIPTION_CANCELLED",
  "SUBSCRIPTION_EXPIRED"
]);

const mapValidationMessage = (message?: string): string => {
  if (!message) return "Please check the form fields and try again.";
  const lower = message.toLowerCase();
  if (lower.includes("invalid enum value") && lower.includes("cash") && lower.includes("upi")) {
    return "Please select a valid payment method for Paid/Partial purchases.";
  }
  if (lower.includes("number must be less than or equal to 100")) {
    return "Requested page size is too large. Please retry.";
  }
  return "Please check the form fields and try again.";
};

const sanitizeUserMessage = (msg?: string): string => {
  if (!msg) return DEFAULT_MESSAGE;
  if (msg.includes("Foreign key constraint") || msg.includes("DB_FK_CONSTRAINT")) {
    return "Selected category, plant, or record was not found. Please refresh and try again.";
  }
  if (msg.includes("Unique constraint violation") || msg.includes("DB_DUPLICATE")) {
    return "A record with the same details already exists.";
  }
  return msg;
};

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
      const defaultUnauthorizedMessage =
        code === "AUTH_INVALID"
          ? "Invalid credentials. Please try again."
          : "Session expired. Please login again.";

      return {
        code,
        statusCode,
        message: errorData?.message ?? backendPayload.message ?? "Unauthorized",
        userMessage: errorData?.userMessage ?? backendPayload.message ?? defaultUnauthorizedMessage,
        field: errorData?.field
      };
    }

    if (statusCode === 403) {
      const isSubscriptionError = SUBSCRIPTION_ERROR_CODES.has(code);
      return {
        code,
        statusCode,
        message: errorData?.message ?? backendPayload.message ?? "Forbidden",
        userMessage: isSubscriptionError
          ? errorData?.userMessage ?? backendPayload.message ?? "This feature is not available on your current plan."
          : "You do not have permission to perform this action.",
        field: errorData?.field
      };
    }

    if (statusCode === 422 || code === ERROR_CODES.validation) {
      const rawMessage = errorData?.message ?? backendPayload.message;
      return {
        code,
        statusCode,
        message: rawMessage ?? "Validation failed",
        userMessage: errorData?.userMessage ?? mapValidationMessage(rawMessage),
        field: errorData?.field
      };
    }

    return {
      code,
      statusCode,
      message: errorData?.message ?? backendPayload.message ?? DEFAULT_MESSAGE,
      userMessage: errorData?.userMessage ?? sanitizeUserMessage(backendPayload.message),
      field: errorData?.field
    };
  }

  if (error instanceof Error) {
    return { code: ERROR_CODES.internalError, message: error.message, userMessage: DEFAULT_MESSAGE };
  }

  return { code: ERROR_CODES.internalError, message: DEFAULT_MESSAGE, userMessage: DEFAULT_MESSAGE };
};
