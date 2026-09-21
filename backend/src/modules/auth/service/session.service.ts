import { Prisma } from "@prisma/client";
import { AppError } from "../../../core/exceptions/app-error";
import { prisma } from "../../../core/prisma/client";
import { resolveSelectableOperationalPlant } from "../../../shared/security/plant-scope";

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

export async function requirePlantReselectionForSessions(
  input: { tenantId: string; plantId: string },
  db: SessionDb = prisma
) {
  return db.session.updateMany({
    where: {
      tenantId: input.tenantId,
      activePlantId: input.plantId,
      status: "ACTIVE"
    },
    data: {
      activePlantId: null,
      plantReselectionRequired: true
    }
  });
}

export class SessionService {
  async getActivePlantContext(input: {
    tenantId: string;
    userId: string;
    currentSessionId: string;
  }) {
    const session = await prisma.session.findFirst({
      where: {
        id: input.currentSessionId,
        tenantId: input.tenantId,
        userId: input.userId,
        status: "ACTIVE",
        expiresAt: { gt: new Date() }
      },
      select: {
        activePlantId: true,
        plantReselectionRequired: true,
        activePlant: {
          select: {
            id: true,
            name: true,
            status: true,
            deletedAt: true,
            isDefault: true,
            timezone: true
          }
        }
      }
    });
    if (!session) {
      throw new AppError("Session not found", 401, "AUTH_UNAUTHORIZED");
    }

    const plant = session.activePlant
      && session.activePlant.status === "ACTIVE"
      && !session.activePlant.deletedAt
      ? {
          id: session.activePlant.id,
          name: session.activePlant.name,
          isDefault: session.activePlant.isDefault,
          timezone: session.activePlant.timezone
        }
      : null;

    return {
      activePlantId: session.activePlantId,
      plant,
      plantReselectionRequired: session.plantReselectionRequired
    };
  }

  async reconcileActivePlant(input: {
    sessionId: string;
    tenantId: string;
    userId: string;
    activePlantId: string | null;
    plantReselectionRequired: boolean;
  }) {
    if (!input.activePlantId) {
      return {
        activePlantId: null,
        plantReselectionRequired: input.plantReselectionRequired,
        invalidated: false
      };
    }

    try {
      await resolveSelectableOperationalPlant(
        input.tenantId,
        input.userId,
        input.activePlantId
      );
      return {
        activePlantId: input.activePlantId,
        plantReselectionRequired: input.plantReselectionRequired,
        invalidated: false
      };
    } catch (error) {
      if (!(error instanceof AppError) || !["PLANT_ACCESS_FORBIDDEN", "USER_ACCESS_REQUIRED"].includes(error.code)) {
        throw error;
      }

      const cleared = await prisma.session.updateMany({
        where: {
          id: input.sessionId,
          tenantId: input.tenantId,
          userId: input.userId,
          status: "ACTIVE",
          activePlantId: input.activePlantId
        },
        data: {
          activePlantId: null,
          plantReselectionRequired: true
        }
      });

      if (cleared.count === 1) {
        return {
          activePlantId: null,
          plantReselectionRequired: true,
          invalidated: true
        };
      }

      const latest = await prisma.session.findFirst({
        where: {
          id: input.sessionId,
          tenantId: input.tenantId,
          userId: input.userId,
          status: "ACTIVE"
        },
        select: {
          activePlantId: true,
          plantReselectionRequired: true
        }
      });

      if (!latest) {
        throw new AppError("Session not found", 401, "AUTH_UNAUTHORIZED");
      }

      return {
        activePlantId: latest.activePlantId,
        plantReselectionRequired: latest.plantReselectionRequired,
        invalidated: false
      };
    }
  }

  async setActivePlant(input: {
    tenantId: string;
    userId: string;
    currentSessionId: string;
    activePlantId: string;
    ipAddress?: string;
  }) {
    return prisma.$transaction(async (tx) => {
      const session = await tx.session.findFirst({
        where: {
          id: input.currentSessionId,
          tenantId: input.tenantId,
          userId: input.userId,
          status: "ACTIVE",
          expiresAt: { gt: new Date() }
        },
        select: {
          id: true,
          activePlantId: true,
          plantReselectionRequired: true
        }
      });
      if (!session) {
        throw new AppError("Session not found", 401, "AUTH_UNAUTHORIZED");
      }

      const plant = await resolveSelectableOperationalPlant(
        input.tenantId,
        input.userId,
        input.activePlantId,
        tx
      );

      const changed =
        session.activePlantId !== plant.id
        || session.plantReselectionRequired;

      if (changed) {
        await tx.session.update({
          where: { id: session.id },
          data: {
            activePlantId: plant.id,
            plantReselectionRequired: false
          }
        });

        await tx.auditLog.create({
          data: {
            tenantId: input.tenantId,
            userId: input.userId,
            plantId: plant.id,
            action: "AUTH_ACTIVE_PLANT_CHANGED",
            entityType: "session",
            entityId: session.id,
            oldValue: {
              activePlantId: session.activePlantId,
              plantReselectionRequired: session.plantReselectionRequired
            },
            newValue: {
              activePlantId: plant.id,
              plantReselectionRequired: false
            },
            ipAddress: input.ipAddress
          }
        });
      }

      return {
        activePlantId: plant.id,
        plant: {
          id: plant.id,
          name: plant.name,
          isDefault: plant.isDefault,
          timezone: plant.timezone
        },
        plantReselectionRequired: false
      };
    });
  }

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
