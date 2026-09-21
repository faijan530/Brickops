import { prisma } from "../../../core/prisma/client";

export class AuthRepository {
  async findUserByEmailOrMobile(identifier: string) {
    return prisma.user.findFirst({
      where: {
        deletedAt: null,
        OR: [{ email: identifier.toLowerCase() }, { mobile: identifier }]
      },
      include: { role: true, tenant: { include: { onboardingStatus: true } } }
    });
  }

  async createSession(input: {
    tenantId: string;
    userId: string;
    refreshTokenId: string;
    activePlantId?: string;
    expiresAt: Date;
    ipAddress?: string;
    userAgent?: string;
  }) {
    return prisma.session.create({ data: input });
  }

  async revokeSessionById(sessionId: string, tenantId: string, userId: string): Promise<void> {
    await prisma.session.updateMany({
      where: {
        id: sessionId,
        tenantId,
        userId,
        status: "ACTIVE"
      },
      data: { status: "REVOKED", revokedAt: new Date() }
    });
  }

  async findActiveSessionByRefreshTokenId(refreshTokenId: string) {
    return prisma.session.findFirst({
      where: {
        refreshTokenId,
        status: "ACTIVE",
        expiresAt: { gt: new Date() },
        tenant: { status: "ACTIVE", deletedAt: null },
        user: { status: "ACTIVE", deletedAt: null }
      },
      include: {
        user: { include: { role: true, tenant: { include: { onboardingStatus: true } } } },
        activePlant: true
      }
    });
  }
}
