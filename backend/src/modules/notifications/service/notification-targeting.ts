import { Prisma } from "@prisma/client";

export type NotificationTargetingInput = {
  tenantId: string;
  actorUserId?: string;
  includeActor?: boolean;
  plantId?: string;
  roleNames: string[];
  involvedUserIds?: string[];
};

export function buildNotificationRecipientWhere(input: NotificationTargetingInput): Prisma.UserWhereInput | null {
  const audienceFilters: Prisma.UserWhereInput[] = [
    ...(input.roleNames.length ? [{ role: { name: { in: input.roleNames } } }] : []),
    ...(input.involvedUserIds?.length ? [{ id: { in: input.involvedUserIds } }] : [])
  ];

  if (!audienceFilters.length) return null;

  return {
    tenantId: input.tenantId,
    status: "ACTIVE",
    deletedAt: null,
    ...(input.actorUserId && !input.includeActor ? { id: { not: input.actorUserId } } : {}),
    AND: [
      { OR: audienceFilters },
      ...(input.plantId ? [{ OR: [
        { role: { name: "Owner" } },
        {
          memberships: {
            some: {
              tenantId: input.tenantId,
              plantId: input.plantId,
              isActive: true,
              plant: { tenantId: input.tenantId, status: "ACTIVE", deletedAt: null }
            }
          }
        }
      ] }] : [])
    ]
  };
}
