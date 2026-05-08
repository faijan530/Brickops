import { RESPONSE_TIME_WARN_MS } from "./logger.constants";
import { withLogContext } from "./pino";

export const performanceLogger = {
  trackApiLatency: (args: { method: string; path: string; responseTime: number; statusCode: number }): void => {
    if (args.responseTime < RESPONSE_TIME_WARN_MS) return;

    const payload = {
      category: "performance",
      severity: "warn",
      responseTime: args.responseTime,
      method: args.method,
      url: args.path,
      statusCode: args.statusCode,
      thresholdMs: RESPONSE_TIME_WARN_MS,
      module: "performance",
      action: "SLOW_API"
    };

    if (args.responseTime > 2000) {
      withLogContext("performance", "SLOW_API").error(payload, "Performance threshold breached");
      return;
    }

    withLogContext("performance", "SLOW_API").warn(payload, "Performance threshold breached");
  }
};
