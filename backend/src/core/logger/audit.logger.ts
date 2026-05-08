import { withLogContext } from "./pino";

export const auditLogger = (input: {
  action: string;
  entityType: string;
  entityId?: string;
  tenantId?: string;
  userId?: string;
  reason?: string;
  metadata?: Record<string, unknown>;
}): void => {
  withLogContext("audit", input.action).info(
    {
      category: "audit",
      severity: "info",
      reason: input.reason,
      tenantId: input.tenantId,
      userId: input.userId,
      module: "audit",
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId,
      metadata: input.metadata
    },
    "Audit event recorded"
  );
};
