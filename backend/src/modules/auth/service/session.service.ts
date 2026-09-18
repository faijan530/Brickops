import { Prisma } from "@prisma/client";
import { AppError } from "../../../core/exceptions/app-error";
import { prisma } from "../../../core/prisma/client";

function deviceSummary(userAgent: string | null) {
  if (!userAgent) return "Unknown device";

  const ua = userAgent.toLowerCase();
  const platform =
    ua.includes("android") ? "Android"
      : ua.includes("iphone") ? "iPhone"
        : ua.includes("ipad") ? "iPad"
          : ua.includes("windows") ? "Windows"
            : ua.includes("mac os") || ua.includes("macintosh") ? "macOS"
              : ua.includes("linux") ? "Linux"
                : "Other";

  const browser =
    ua.includes("edg/") ? "Edge"
      : ua.includes("chrome/") ? "Chrome"
        : ua.includes("firefox/") ? "Firefox"
          : ua.includes("safari/") ? "Safari"
            : null;

  return browser ? `${platform} · ${browser}` : platform;
}

type SessionDb = Pick<Prisma.TransactionClient, "session">;

export async function revokeAllActiveUserSessions(
  input: { userId: string; tenantId?: string },
  db: SessionDb = prisma
) {
  return db.session.updateMany({
    where: {
      userId: input.userId,
      ...(input.tenantId ? { tenantId: input.tenantId } : {}),
      status: "ACTIVE"
    },
    data: {
      status: "REVOKED",
      revokedAt: new Date()
    }
  });
}

export class SessionService {
  async listOwn(input: {
    tenantId: string;
    userId: string;
    currentSessionId: string;
  }) {
    const rows = await prisma.session.findMany({
      where: {
        tenantId: input.tenantId,
        userId: input.userId
      },
      select: {
        id: true,
        status: true,
        activePlantId: true,
        expiresAt: true,
        createdAt: true,
        updatedAt: true,
        revokedAt: true,
        userAgent: true,
        activePlant: {
          select: {
            id: true,
            name: true,
            status: true,
            deletedAt: true
          }
        }
      },
      orderBy: [{ status: "asc" }, { updatedAt: "desc" }, { createdAt: "desc" }]
    });

    const now = Date.now();
    return rows.map((row) => ({
      id: row.id,
      status: row.status === "ACTIVE" && row.expiresAt.getTime() <= now ? "EXPIRED" : row.status,
      currentSession: row.id === input.currentSessionId,
      deviceSummary: deviceSummary(row.userAgent),
      activePlant: row.activePlant && !row.activePlant.deletedAt
        ? {
            id: row.activePlant.id,
            name: row.activePlant.name,
            status: row.activePlant.status
          }
        : null,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      expiresAt: row.expiresAt,
      revokedAt: row.revokedAt
    }));
  }

  async revokeOwn(input: {
    tenantId: string;
    userId: string;
    sessionId: string;
    currentSessionId: string;
    ipAddress?: string;
  }) {
    return prisma.$transaction(async (tx) => {
      const owned = await tx.session.findFirst({
        where: {
          id: input.sessionId,
          tenantId: input.tenantId,
          userId: input.userId
        },
        select: { id: true, status: true }
      });

      if (!owned) {
        throw new AppError("Session not found", 404, "AUTH_SESSION_NOT_FOUND");
      }

      let changed = false;
      if (owned.status === "ACTIVE") {
        const result = await tx.session.updateMany({
          where: {
            id: input.sessionId,
            tenantId: input.tenantId,
            userId: input.userId,
            status: "ACTIVE"
          },
          data: {
            status: "REVOKED",
            revokedAt: new Date()
          }
        });
        changed = result.count === 1;
      }

      if (changed) {
        await tx.auditLog.create({
          data: {
            tenantId: input.tenantId,
            userId: input.userId,
            action: "AUTH_SESSION_REVOKED",
            entityType: "session",
            entityId: input.sessionId,
            ipAddress: input.ipAddress
          }
        });
      }

      return {
        id: input.sessionId,
        revoked: true,
        alreadyInactive: !changed,
        currentSession: input.sessionId === input.currentSessionId
      };
    });
  }

  async revokeOthers(input: {
    tenantId: string;
    userId: string;
    currentSessionId: string;
    ipAddress?: string;
  }) {
    return prisma.$transaction(async (tx) => {
      const result = await tx.session.updateMany({
        where: {
          tenantId: input.tenantId,
          userId: input.userId,
          status: "ACTIVE",
          id: { not: input.currentSessionId }
        },
        data: {
          status: "REVOKED",
          revokedAt: new Date()
        }
      });

      if (result.count > 0) {
        await tx.auditLog.create({
          data: {
            tenantId: input.tenantId,
            userId: input.userId,
            action: "AUTH_OTHER_SESSIONS_REVOKED",
            entityType: "user",
            entityId: input.userId,
            newValue: { revokedCount: result.count },
            ipAddress: input.ipAddress
          }
        });
      }

      return {
        revokedCount: result.count,
        currentSessionId: input.currentSessionId
      };
    });
  }
}

export const sessionService = new SessionService();
