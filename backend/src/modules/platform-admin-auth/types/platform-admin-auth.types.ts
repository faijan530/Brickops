import type { PlatformAdminRole } from "@prisma/client";

export interface PlatformAdminAuthContext {
  platformAdminId: string;
  role: PlatformAdminRole;
  permissions: string[];
  sessionId: string;
}

export interface PlatformAccessPayload {
  sub: string;
  role: PlatformAdminRole;
  permissions: string[];
  sessionId: string;
  tokenType: "platform_access";
}

export interface PlatformRefreshPayload {
  sub: string;
  tokenId: string;
  sessionId: string;
  tokenType: "platform_refresh";
}

export interface PlatformMfaChallengePayload {
  sub: string;
  tokenType: "platform_mfa_challenge";
}

declare global {
  namespace Express {
    interface Request {
      platformAuth?: PlatformAdminAuthContext;
    }
  }
}
