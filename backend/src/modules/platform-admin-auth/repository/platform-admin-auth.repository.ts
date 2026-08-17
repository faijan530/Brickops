import { prisma } from "../../../core/prisma/client";

export class PlatformAdminAuthRepository {
  findByEmail(email: string) {
    return prisma.platformAdmin.findUnique({ where: { email: email.toLowerCase() } });
  }

  findById(id: string) {
    return prisma.platformAdmin.findUnique({ where: { id } });
  }

  createSession(input: { platformAdminId: string; refreshTokenId: string; expiresAt: Date; ipAddress?: string; userAgent?: string }) {
    return prisma.platformAdminSession.create({ data: input });
  }

  findActiveSessionById(id: string) {
    return prisma.platformAdminSession.findFirst({
      where: { id, status: "ACTIVE", expiresAt: { gt: new Date() }, platformAdmin: { status: "ACTIVE" } },
      include: { platformAdmin: true }
    });
  }

  findActiveSessionByRefreshTokenId(refreshTokenId: string) {
    return prisma.platformAdminSession.findFirst({
      where: { refreshTokenId, status: "ACTIVE", expiresAt: { gt: new Date() }, platformAdmin: { status: "ACTIVE" } },
      include: { platformAdmin: true }
    });
  }

  revokeSession(id: string) {
    return prisma.platformAdminSession.updateMany({ where: { id, status: "ACTIVE" }, data: { status: "REVOKED", revokedAt: new Date() } });
  }

  markLogin(id: string) {
    return prisma.platformAdmin.update({ where: { id }, data: { lastLoginAt: new Date() } });
  }
}
