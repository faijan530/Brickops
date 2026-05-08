import { Role } from "@prisma/client";

export interface AuthContext {
  userId: string;
  tenantId: string;
  roleId: string;
  roleName: string;
  activePlantId?: string;
  sessionId: string;
}

declare global {
  namespace Express {
    interface Request {
      auth?: AuthContext;
    }
  }
}

export interface JwtAccessPayload {
  sub: string;
  tenantId: string;
  roleId: string;
  roleName: string;
  activePlantId?: string;
  sessionId: string;
}

export interface JwtRefreshPayload {
  sub: string;
  tenantId: string;
  tokenId: string;
  sessionId: string;
}

export type AuthenticatedRole = Pick<Role, "id" | "name">;