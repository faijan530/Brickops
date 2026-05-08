import { prisma } from "../../../core/prisma/client";

export class RbacRepository {
  async getRoleById(roleId: string) {
    return prisma.role.findUnique({ where: { id: roleId } });
  }
}