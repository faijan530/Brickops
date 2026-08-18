import { AppError } from "../exceptions/app-error";
import { config } from "../config";
import { withLogContext } from "./pino";

export const errorLogger = {
  log: (input: {
    module: string;
    action: string;
    errorCode: string;
    err: Error;
    method?: string;
    url?: string;
  }): void => {
    const isExpectedClientError = input.err instanceof AppError && input.err.isOperational && input.err.statusCode < 500;
    const log = withLogContext(input.module, input.action);
    const metadata = {
      category: isExpectedClientError ? "request_rejected" : "error",
      severity: isExpectedClientError ? "warn" : "error",
      errorCode: input.errorCode,
      method: input.method,
      url: input.url,
      module: input.module,
      action: input.action,
      err: {
        name: input.err.name,
        message: input.err.message,
        ...(config.NODE_ENV === "development" && !isExpectedClientError ? { stack: input.err.stack } : {})
      }
    };

    if (isExpectedClientError) {
      log.warn(metadata, "Request rejected by application rule");
      return;
    }

    log.error(metadata, "Unhandled request error");
  }
};
