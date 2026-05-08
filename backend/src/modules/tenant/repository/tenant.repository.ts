import { prisma } from "../../../core/prisma/client";
import { DEFAULT_ROLES } from "../../../shared/constants/roles";

export class TenantRepository {
  async getTenantById(tenantId: string) {
    return prisma.tenant.findUnique({ where: { id: tenantId } });
  }

  async createTenantWithOwnerAndPlant(input: {
    tenant: { name: string; businessType: string; gstin?: string; mobile: string; email: string };
    owner: { fullName: string; email: string; mobile: string; passwordHash: string };
    plant: { name: string; address: string; state: string; district: string };
  }) {
    return prisma.$transaction(async (tx) => {
      const tenant = await tx.tenant.create({ data: input.tenant });
      const roles = await Promise.all(
        DEFAULT_ROLES.map((name) => tx.role.create({ data: { tenantId: tenant.id, name, permissions: [] } }))
      );
      const ownerRole = roles.find((role) => role.name === "Owner");
      if (!ownerRole) throw new Error("Owner role not seeded");

      const user = await tx.user.create({
        data: {
          tenantId: tenant.id,
          fullName: input.owner.fullName,
          email: input.owner.email,
          mobile: input.owner.mobile,
          passwordHash: input.owner.passwordHash,
          roleId: ownerRole.id
        }
      });

      const plant = await tx.plant.create({
        data: {
          tenantId: tenant.id,
          name: input.plant.name,
          address: input.plant.address,
          state: input.plant.state,
          district: input.plant.district
        }
      });

      await tx.userPlant.create({ data: { userId: user.id, plantId: plant.id } });

      return { tenant, user, plant, role: ownerRole };
    });
  }
}