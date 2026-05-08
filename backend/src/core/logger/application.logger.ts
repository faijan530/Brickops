import { withLogContext } from "./pino";

export const applicationLogger = {
  businessEvent: (input: {
    action: string;
    entityType: string;
    entityId?: string;
    module?: string;
    reason?: string;
    severity?: "info" | "warn" | "error";
  }): void => {
    const logger = withLogContext(input.module ?? "application", input.action);
    const payload = {
      category: "application",
      severity: input.severity ?? "info",
      reason: input.reason,
      entityType: input.entityType,
      entityId: input.entityId,
      module: input.module ?? "application",
      action: input.action
    };

    if ((input.severity ?? "info") === "error") {
      logger.error(payload, `Business event: ${input.action}`);
      return;
    }

    if ((input.severity ?? "info") === "warn") {
      logger.warn(payload, `Business event: ${input.action}`);
      return;
    }

    logger.info(payload, `Business event: ${input.action}`);
  }
};