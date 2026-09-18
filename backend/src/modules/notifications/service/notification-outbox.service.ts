import { randomUUID } from "node:crypto";
import type { Prisma } from "@prisma/client";
import { AppError } from "../../../core/exceptions/app-error";
import { prisma } from "../../../core/prisma/client";

const MAX_PAYLOAD_BYTES = 16 * 1024;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const FORBIDDEN_PAYLOAD_KEY = /(password|passcode|otp|token|secret|authorization|cookie|api[_-]?key|tenant[_-]?id)/i;

export type NotificationOutboxDb = Pick<Prisma.TransactionClient, "$queryRaw">;

type OutboxRow = {
  id: string;
  tenantId: string;
  eventCode: string;
  aggregateType: string;
  aggregateId: string;
  status: string;
  attempts: number;
  availableAt: Date;
  processedAt: Date | null;
  dedupeKey: string;
  createdAt: Date;
};

export type NotificationOutboxInput = {
  tenantId: string;
  eventCode: string;
  aggregateType: string;
  aggregateId: string;
  dedupeKey: string;
  payload?: Record<string, unknown>;
  availableAt?: Date;
};

function requireBounded(value: string, field: string, max: number) {
  const normalized = value.trim();
  if (!normalized || normalized.length > max) {
    throw new AppError(
      \`Invalid notification outbox \${field}\`,
      400,
      "NOTIFICATION_OUTBOX_INPUT_INVALID"
    );
  }
  return normalized;
}

function assertSafePayloadValue(value: unknown, path: string, seen: Set<object>): void {
  if (value == null || typeof value === "string" || typeof value === "boolean") return;
  if (typeof value === "number") {
    if (!Number.isFinite(value)) {
      throw new AppError("Notification outbox payload contains a non-finite number", 400, "NOTIFICATION_OUTBOX_PAYLOAD_INVALID");
    }
    return;
  }
  if (typeof value !== "object") {
    throw new AppError("Notification outbox payload must be JSON-safe", 400, "NOTIFICATION_OUTBOX_PAYLOAD_INVALID");
  }

  if (seen.has(value)) {
    throw new AppError("Notification outbox payload cannot contain circular data", 400, "NOTIFICATION_OUTBOX_PAYLOAD_INVALID");
  }
  seen.add(value);

  if (Array.isArray(value)) {
    if (value.length > 100) {
      throw new AppError("Notification outbox payload array is too large", 400, "NOTIFICATION_OUTBOX_PAYLOAD_INVALID");
    }
    value.forEach((item, index) => assertSafePayloadValue(item, \`\${path}[\${index}]\`, seen));
  } else {
    const entries = Object.entries(value as Record<string, unknown>);
    if (entries.length > 100) {
      throw new AppError("Notification outbox payload object is too large", 400, "NOTIFICATION_OUTBOX_PAYLOAD_INVALID");
    }
    for (const [key, child] of entries) {
      if (FORBIDDEN_PAYLOAD_KEY.test(key)) {
        throw new AppError(
          \`Notification outbox payload contains forbidden field at \${path}.\${key}\`,
          400,
          "NOTIFICATION_OUTBOX_PAYLOAD_FORBIDDEN"
        );
      }
      assertSafePayloadValue(child, \`\${path}.\${key}\`, seen);
    }
  }

  seen.delete(value);
}

export function normalizeNotificationOutboxInput(input: NotificationOutboxInput) {
  const tenantId = requireBounded(input.tenantId, "tenantId", 64);
  if (!UUID_RE.test(tenantId)) {
    throw new AppError("Invalid notification outbox tenantId", 400, "NOTIFICATION_OUTBOX_INPUT_INVALID");
  }
  const eventCode = requireBounded(input.eventCode, "eventCode", 120);
  const aggregateType = requireBounded(input.aggregateType, "aggregateType", 80);
  const aggregateId = requireBounded(input.aggregateId, "aggregateId", 160);
  const dedupeKey = requireBounded(input.dedupeKey, "dedupeKey", 200);
  const payload = input.payload ?? {};

  assertSafePayloadValue(payload, "payload", new Set());

  let payloadJson: string;
  try {
    payloadJson = JSON.stringify(payload);
  } catch {
    throw new AppError("Notification outbox payload must be JSON-safe", 400, "NOTIFICATION_OUTBOX_PAYLOAD_INVALID");
  }

  if (Buffer.byteLength(payloadJson, "utf8") > MAX_PAYLOAD_BYTES) {
    throw new AppError("Notification outbox payload exceeds 16KB", 400, "NOTIFICATION_OUTBOX_PAYLOAD_TOO_LARGE");
  }

  const availableAt = input.availableAt ?? new Date();
  if (!(availableAt instanceof Date) || Number.isNaN(availableAt.getTime())) {
    throw new AppError("Invalid notification outbox availableAt", 400, "NOTIFICATION_OUTBOX_INPUT_INVALID");
  }

  return { tenantId, eventCode, aggregateType, aggregateId, dedupeKey, payloadJson, availableAt };
}

export class NotificationOutboxService {
  async enqueue(input: NotificationOutboxInput, db: NotificationOutboxDb = prisma): Promise<OutboxRow> {
    const normalized = normalizeNotificationOutboxInput(input);
    const id = randomUUID();

    const rows = await db.$queryRaw<OutboxRow[]>\`
      INSERT INTO "NotificationOutbox" (
        "id", "tenantId", "eventCode", "aggregateType", "aggregateId",
        "payload", "status", "attempts", "availableAt", "dedupeKey",
        "createdAt", "updatedAt"
      )
      VALUES (
        \${id}::uuid,
        \${normalized.tenantId}::uuid,
        \${normalized.eventCode},
        \${normalized.aggregateType},
        \${normalized.aggregateId},
        \${normalized.payloadJson}::jsonb,
        'PENDING'::"NotificationOutboxStatus",
        0,
        \${normalized.availableAt},
        \${normalized.dedupeKey},
        CURRENT_TIMESTAMP,
        CURRENT_TIMESTAMP
      )
      ON CONFLICT ("tenantId", "dedupeKey") DO UPDATE SET
        "updatedAt" = "NotificationOutbox"."updatedAt"
      RETURNING
        "id", "tenantId", "eventCode", "aggregateType", "aggregateId",
        "status"::text AS "status", "attempts", "availableAt", "processedAt",
        "dedupeKey", "createdAt"
    \`;

    const row = rows[0];
    if (!row) {
      throw new AppError("Notification outbox enqueue failed", 500, "NOTIFICATION_OUTBOX_ENQUEUE_FAILED");
    }
    return row;
  }
}

export const notificationOutboxService = new NotificationOutboxService();
