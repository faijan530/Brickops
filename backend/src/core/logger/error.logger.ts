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
    withLogContext(input.module, input.action).error(
      {
        category: "error",
        severity: "error",
        errorCode: input.errorCode,
        method: input.method,
        url: input.url,
        module: input.module,
        action: input.action,
        err: {
          name: input.err.name,
          message: input.err.message,
          ...(config.NODE_ENV === "development" ? { stack: input.err.stack } : {})
        }
      },
      "Unhandled request error"
    );
  }
};