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

const DEFAULT_MESSAGE = "We couldn't complete this action. Please try again.";
const SUBSCRIPTION_ERROR_CODES = new Set([
  "PLAN_FEATURE_NOT_AVAILABLE",
  "PLAN_PLANT_LIMIT_REACHED",
  "PLAN_USER_LIMIT_REACHED",
  "SUBSCRIPTION_REQUIRED",
  "SUBSCRIPTION_SUSPENDED",
  "SUBSCRIPTION_CANCELLED",
  "SUBSCRIPTION_EXPIRED"
]);

const friendlyBusinessMessage = (message?: string): string | null => {
  if (!message) return null;
  const lower = message.toLowerCase();

  if (lower.includes("gstin") && (lower.includes("checksum") || lower.includes("looks incorrect") || lower.includes("valid gstin") || lower.includes("gstin is invalid"))) {
    return "GSTIN looks incorrect. Please enter the 15-character GSTIN exactly as shown on the GST certificate.";
  }
  if (lower.includes("gstin") && lower.includes("state") && (lower.includes("does not match") || lower.includes("must match"))) {
    return "This GSTIN does not match the selected state. Please check the GSTIN or choose the correct state.";
  }
  if (lower.includes("state is required") && lower.includes("gstin")) {
    return "Please select the state when entering a GSTIN.";
  }
  if (lower.includes("gst registration") && (lower.includes("required") || lower.includes("not configured"))) {
    return "GST billing is not ready for this plant yet. Please complete GST & Tax Settings first.";
  }
  if (lower.includes("place of supply") && lower.includes("required")) {
    return "Customer state is required for GST billing. Please add the customer's state and try again.";
  }
  if (lower.includes("non-gst item") && lower.includes("gst invoice")) {
    return "This item is marked as Non-GST, so it cannot be added to a GST bill. Use Non-GST billing or update the item's tax settings.";
  }
  if (lower.includes("hsn") && (lower.includes("required") || lower.includes("missing") || lower.includes("invalid"))) {
    return "HSN details are missing or incorrect. Please check the item's GST & Tax Settings.";
  }
  if (lower.includes("gst rate") && (lower.includes("required") || lower.includes("greater than zero") || lower.includes("invalid"))) {
    return "GST rate is missing or incorrect. Please check the item's GST & Tax Settings.";
  }
  if (lower.includes("10-digit") && lower.includes("mobile")) {
    return "Please enter a valid 10-digit mobile number.";
  }
  return null;
};

const userFacing = (message?: string, fallback = DEFAULT_MESSAGE) =>
  friendlyBusinessMessage(message) ?? message ?? fallback;

const mapValidationMessage = (message?: string): string => {
  if (!message) return "Please check the highlighted details and try again.";
  const friendly = friendlyBusinessMessage(message);
  if (friendly) return friendly;

  const lower = message.toLowerCase();
  if (lower.includes("invalid enum value") && lower.includes("cash") && lower.includes("upi")) {
    return "Please select a valid payment method for Paid/Partial purchases.";
  }
  if (lower.includes("number must be less than or equal to 100")) {
    return "Requested page size is too large. Please retry.";
  }
  return "Please check the highlighted details and try again.";
};

const sanitizeUserMessage = (msg?: string): string => {
  if (!msg) return DEFAULT_MESSAGE;
  const friendly = friendlyBusinessMessage(msg);
  if (friendly) return friendly;
  if (msg.includes("Foreign key constraint") || msg.includes("DB_FK_CONSTRAINT")) {
    return "The selected record could not be found. Please refresh and try again.";
  }
  if (msg.includes("Unique constraint violation") || msg.includes("DB_DUPLICATE")) {
    return "A record with the same details already exists.";
  }
  return msg;
};

export const errorMapper = (error: unknown): AppClientError => {
  if (typeof error === "object" && error !== null && "userMessage" in error) {
    const typed = error as Partial<AppClientError>;
    const candidate = typed.userMessage ?? typed.message;
    return {
      code: typed.code ?? ERROR_CODES.internalError,
      message: typed.message ?? candidate ?? DEFAULT_MESSAGE,
      userMessage: userFacing(candidate),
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
    const rawMessage = errorData?.message ?? backendPayload.message;
    const backendUserMessage = errorData?.userMessage;

    if (error.code === "ECONNABORTED") {
      return {
        code: ERROR_CODES.timeout,
        message: "Request timeout",
        userMessage: "This is taking longer than expected. Please try again."
      };
    }

    if (!error.response) {
      return {
        code: ERROR_CODES.networkOffline,
        message: error.message,
        userMessage: "Unable to reach the server. Please check your internet connection and try again.",
        isOffline: true
      };
    }

    if (statusCode === 401) {
      const defaultUnauthorizedMessage =
        code === "AUTH_INVALID"
          ? "Mobile/email or password is incorrect. Please try again."
          : "Your session has expired. Please login again.";
      const candidate = backendUserMessage ?? backendPayload.message;
      return {
        code,
        statusCode,
        message: rawMessage ?? "Unauthorized",
        userMessage: candidate ? userFacing(candidate, defaultUnauthorizedMessage) : defaultUnauthorizedMessage,
        field: errorData?.field
      };
    }

    if (statusCode === 403) {
      const isSubscriptionError = SUBSCRIPTION_ERROR_CODES.has(code);
      const candidate = backendUserMessage ?? backendPayload.message;
      return {
        code,
        statusCode,
        message: rawMessage ?? "Forbidden",
        userMessage: isSubscriptionError
          ? candidate ? userFacing(candidate, "This feature is not available on your current plan.") : "This feature is not available on your current plan."
          : "You don't have permission to do this. Please contact the Owner/Admin if you need access.",
        field: errorData?.field
      };
    }

    if (statusCode === 422 || code === ERROR_CODES.validation) {
      const candidate = backendUserMessage ?? rawMessage;
      return {
        code,
        statusCode,
        message: rawMessage ?? "Validation failed",
        userMessage: candidate ? friendlyBusinessMessage(candidate) ?? (backendUserMessage ? candidate : mapValidationMessage(rawMessage)) : mapValidationMessage(rawMessage),
        field: errorData?.field
      };
    }

    const candidate = backendUserMessage ?? rawMessage;
    return {
      code,
      statusCode,
      message: rawMessage ?? DEFAULT_MESSAGE,
      userMessage: candidate ? friendlyBusinessMessage(candidate) ?? sanitizeUserMessage(candidate) : DEFAULT_MESSAGE,
      field: errorData?.field
    };
  }

  if (error instanceof Error) {
    return { code: ERROR_CODES.internalError, message: error.message, userMessage: DEFAULT_MESSAGE };
  }

  return { code: ERROR_CODES.internalError, message: DEFAULT_MESSAGE, userMessage: DEFAULT_MESSAGE };
};
